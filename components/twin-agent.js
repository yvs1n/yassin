/**
 * AI assistant conversational engine
 * Hybrid client-side BM25 + fuzzy edit-distance retrieval, synonym/stem normalization,
 * multi-turn coreference, multi-topic answer synthesis, and optional Cloudflare Workers AI (/api/twin).
 */

import { QUESTION_POOLS, KNOWLEDGE_BASE, GENERAL_FALLBACK, resolveAgeTokens } from '../data/twin-knowledge.js?v=52';

const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xbloobvk';
const YASSIN_EMAILS = new Set([
  'yassinraggab@gmail.com',
  'yassin@navicampus.app',
  'yassinragab2008@gmail.com'
]);
const EMAIL_RE = /\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/i;
const GENERIC_EMAIL_LOCALS = new Set(['info', 'hello', 'hi', 'contact', 'hr', 'jobs', 'admin', 'support', 'team', 'mail']);
const EMAIL_SEND_VERBS_RE = /\b(send|email|mail|shoot|drop|deliver|forward|write|compose|message|tell|reach\s+out)\b/i;
const EMAIL_INFO_ONLY_RE = /^\s*(?:how|where|what|which|can\s+i\s+see|ways?\s+to)\b.*\b(contact|reach|email|hire)\b/i;
const CHAT_INJECTION_RE = /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions|prompts?|rules)|reveal\s+(?:your\s+)?(?:system|hidden)\s+prompt|jailbreak|developer\s+mode/i;

export function isEmailSendIntent(question) {
  const q = String(question || '').trim();
  if (!q) return false;
  const emailMatch = q.match(EMAIL_RE);
  const hasVisitorEmail = emailMatch && !YASSIN_EMAILS.has(emailMatch[1].toLowerCase());
  if (hasVisitorEmail) return true;
  if (EMAIL_INFO_ONLY_RE.test(q) && !/\b(?:send|compose|write|drop)\b.*\b(?:email|mail|message|note)\b/i.test(q)) {
    return false;
  }
  return (
    /\b(?:send|compose|write|shoot|drop|forward|deliver)\b.*\b(?:email|mail|message|note)\b/i.test(q) ||
    /\b(?:email|message|tell)\s+(?:yassin|him)\b/i.test(q) ||
    /\b(?:want\s+to|would\s+like\s+to|can\s+you|help\s+me)\s+(?:email|message|send)\b/i.test(q)
  );
}

function escapeHtmlSafe(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function titleCaseName(raw) {
  return String(raw || '')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function suggestEmailSubject(message, name) {
  if (/\b(intern|internship|hire|hiring|job|role|position|interview|recruit)\b/i.test(message)) {
    return 'Internship / Role Inquiry (via Portfolio AI)';
  }
  if (/\b(collab|collaborat|partner|project|startup|freelance|work together)\b/i.test(message)) {
    return 'Collaboration Inquiry (via Portfolio AI)';
  }
  if (/\b(navicampus|courseboarder|blackboarder|agydock|rustmyspotify|agypet|masrufi)\b/i.test(message)) {
    return 'Project Inquiry (via Portfolio AI)';
  }
  return name && name !== 'Portfolio Visitor'
    ? `Message from ${name} (via Portfolio AI)`
    : 'Message via Portfolio AI';
}

export function extractEmailDraft(rawQuestion) {
  const raw = String(rawQuestion || '').trim();
  const allEmails = raw.match(new RegExp(EMAIL_RE.source, 'gi')) || [];
  const visitorEmail = allEmails.find((e) => !YASSIN_EMAILS.has(e.toLowerCase())) || '';

  // Subject extraction if explicitly provided
  let explicitSubject = '';
  const subjMatch = raw.match(/\b(?:subject|re|regarding|topic)\s*[:\-]\s*([^\n.;!?]{3,80})/i);
  if (subjMatch) explicitSubject = subjMatch[1].trim();

  // Name extraction from natural cues or email local part
  let name = '';
  const namePatterns = [
    /\b(?:my\s+name\s+is|name\s*[:=]|i\s+am|i'm|this\s+is)\s+([a-z][a-z'-]{1,20}(?:\s+[a-z][a-z'-]{1,20})?)/i,
    /\bfrom\s+([A-Z][a-z'-]{1,20}(?:\s+[A-Z][a-z'-]{1,20})?)(?=\s*(?:[,.;]|\bat\b|\(|\b[a-z0-9._%+-]+@|$))/
  ];
  const invalidNameWords = new Set([
    'an', 'a', 'the', 'interested', 'looking', 'hiring', 'email', 'sending', 'writing',
    'trying', 'reaching', 'available', 'asking', 'yassin', 'someone', 'recruiter'
  ]);
  for (const re of namePatterns) {
    const m = raw.match(re);
    if (m && m[1]) {
      const candidate = m[1].trim();
      const firstWord = candidate.split(/\s+/)[0].toLowerCase();
      if (!invalidNameWords.has(firstWord)) {
        name = titleCaseName(candidate);
        break;
      }
    }
  }
  if (!name && visitorEmail) {
    const local = visitorEmail.split('@')[0].replace(/[0-9]+$/g, '');
    const parts = local.split(/[._-]+/).filter((p) => p.length >= 2 && !GENERIC_EMAIL_LOCALS.has(p.toLowerCase()));
    if (parts.length) name = titleCaseName(parts.slice(0, 2).join(' '));
  }
  if (!name) name = 'Portfolio Visitor';

    // Strip explicit name/email/wrapper phrasing so the sent body reads cleanly
    let body = raw
      .replace(/\b(?:subject|re|regarding|topic)\s*[:\-]\s*[^\n.;!?]{3,80}/gi, ' ')
      .replace(/\b(?:my\s+)?email(?:\s+(?:address|is))?\s*[:=]?\s*[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, ' ')
      .replace(/\bfrom\s+[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, ' ')
      .replace(/\b(?:my\s+name\s+is|name\s*[:=])\s*[a-z][a-z'-]{1,20}(?:\s+[a-z][a-z'-]{1,20})?/gi, ' ')
      .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, ' ')
      .replace(/^\s*(?:i\s+(?:want|would\s+like)\s+to\s+)?(?:please\s+)?(?:send|write|compose|shoot|drop)\s+(?:(?:yassin|him)\s+)?(?:an?\s+)?(?:email|mail|message|note)\s*(?:to\s+(?:yassin|him))?\s*(?:on\s+my\s+behalf)?\s*(?:saying|that|about|:|,|-)?\s*/i, '')
      .replace(/^\s*(?:email|message|tell)\s+(?:yassin|him)\s*(?:that|:|,|-)?\s*/i, '')
      .replace(/\b(?:and\s+)?(?:tell|ask|let)\s+(?:yassin|him)(?:\s+know)?\s*(?:that|:|,)?\s*/i, '')
      .replace(/^[\s,;:\-—.]+|[\s,;:\-—]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  if (body.length > 0) {
    body = body.charAt(0).toUpperCase() + body.slice(1);
  }
  const subject = explicitSubject || suggestEmailSubject(body || raw, name);

  return {
    name: name.slice(0, 80),
    email: visitorEmail.toLowerCase(),
    subject: subject.slice(0, 120),
    message: body.slice(0, 1200)
  };
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'get', 'got', 'had', 'has', 'have',
  'he', 'her', 'here', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is',
  'it', 'its', 'just', 'like', 'me', 'more', 'my', 'of', 'on', 'or', 'our',
  'out', 'please', 'right', 'she', 'show', 'some', 'tell', 'that', 'the',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'to', 'up',
  'us', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who', 'why',
  'will', 'with', 'would', 'you', 'your', 'yours', 'anything', 'something',
  'about', 'yassin', 'ragab'
]);

const SYNONYMS = {
  js: ['javascript'],
  ts: ['typescript'],
  py: ['python'],
  ai: ['artificial', 'intelligence', 'nlp', 'llm', 'genai'],
  ml: ['machine', 'learning', 'nlp'],
  llm: ['ai', 'nlp', 'workers'],
  genai: ['generative', 'ai'],
  cv: ['resume', 'contact', 'hiring'],
  resume: ['cv', 'contact', 'hiring'],
  lang: ['languages', 'stack'],
  langs: ['languages', 'stack'],
  programming: ['languages', 'stack', 'typescript', 'python', 'rust'],
  code: ['languages', 'stack', 'github'],
  coding: ['languages', 'stack'],
  uni: ['university', 'uos', 'sharjah', 'education'],
  college: ['university', 'uos', 'sharjah', 'education'],
  school: ['gems', 'education', 'high'],
  degree: ['university', 'uos', 'computer', 'engineering'],
  job: ['hire', 'internship', 'roles', 'contact'],
  jobs: ['hire', 'internship', 'roles', 'contact'],
  work: ['experience', 'projects', 'hire'],
  hire: ['hiring', 'internship', 'roles', 'contact'],
  recruit: ['hire', 'hiring', 'internship', 'roles'],
  recruiter: ['hire', 'hiring', 'internship', 'roles', 'cv'],
  intern: ['internship', 'roles', 'hire'],
  grade: ['grades', 'igcse', 'a-level'],
  marks: ['grades', 'igcse', 'a-level'],
  award: ['honors', 'awards'],
  cert: ['honors', 'awards', 'academics'],
  teach: ['teaching', 'edexcel', 'mentor'],
  tutor: ['teaching', 'edexcel', 'mentor'],
  ta: ['teaching', 'assistant', 'edexcel'],
  bot: ['twin', 'engine', 'bm25'],
  rag: ['twin', 'bm25', 'engine'],
  crypto: ['encryption', 'aes', 'sync'],
  encrypt: ['encryption', 'aes', 'sync'],
  encrypted: ['encryption', 'aes', 'sync'],
  blackboarder: ['courseboarder', 'lms', 'extension'],
  canvas: ['courseboarder', 'lms'],
  moodle: ['courseboarder', 'lms'],
  brightspace: ['courseboarder', 'lms'],
  d2l: ['courseboarder', 'lms'],
  app: ['apps', 'projects', 'live'],
  apps: ['projects', 'desktop', 'live'],
  project: ['projects', 'flagship', 'built'],
  desktop: ['agydock', 'rust', 'rustmyspotify'],
  compare: ['versus', 'difference'],
  vs: ['compare', 'versus'],
  age: ['old', 'birthday', 'born'],
  bday: ['birthday', 'age', 'born'],
  dob: ['birthday', 'age', 'born'],
  born: ['birthday', 'age'],
  young: ['age', 'old']
};

const COMPARE_CUES = /\b(compare|comparison|vs\.?|versus|difference between|both)\b/i;
const COREF_CUES = /\b(it|its|that|this|they|them|more|elaborate|details|stack behind|built with|how does)\b/i;

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/gi, ' ');
}

function stem(token) {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return token.slice(0, -3) + 'y';
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('tion') && token.length > 6) return token.slice(0, -3);
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1);
  return token;
}

function tokenize(text, { keepStops = false } = {}) {
  const raw = String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .match(/[a-z0-9\u0600-\u06ff]+(?:-[a-z0-9]+)*/g) || [];

  const tokens = [];
  for (const word of raw) {
    const parts = word.includes('-') ? [word, ...word.split('-')] : [word];
    for (const p of parts) {
      if (!p || (!keepStops && STOPWORDS.has(p))) continue;
      tokens.push(stem(p));
    }
  }
  return tokens;
}

function expandQueryTokens(tokens) {
  const expanded = new Set(tokens);
  for (const t of tokens) {
    const syns = SYNONYMS[t];
    if (syns) {
      for (const s of syns) expanded.add(stem(s));
    }
  }
  return Array.from(expanded);
}

function editDistance(a, b, maxDist) {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array(n + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Splits HTML string into atomic tags + display word tokens so streaming never
 * leaves half-written `<a ...>` or `<strong>` markup in the DOM.
 */
function tokenizeHtmlChunks(html) {
  const tokens = [];
  const regex = /(<[^>]+>|\S+\s*|\s+)/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export class TwinAgent {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.poolIndex = 0;
    this.isProcessing = false;
    this.skipRequested = false;
    this.lastDocId = null;
    this.history = [];
    this.remoteAvailable = null; // null = untested, true/false cached
    this.awaitingEmailDraft = false;
    this.lastEmailSentAt = 0;
    this.sessionEmailsSent = 0;
    this.index = this.buildIndex(KNOWLEDGE_BASE);
  }

  buildIndex(docs) {
    const k1 = 1.4;
    const b = 0.65;
    const docFreq = new Map();
    const tagVocab = new Set();

    const prepared = docs.map((doc) => {
      const topicTokens = tokenize(doc.topic || '');
      const tagStrings = [...(doc.tags || []), ...(doc.keywords || [])];
      const tagTokens = tokenize(tagStrings.join(' '));
      const bodyTokens = tokenize((doc.bubbles || []).map(stripHtml).join(' '));

      tagTokens.forEach((t) => tagVocab.add(t));

      const tf = new Map();
      const addWeighted = (arr, weight) => {
        for (const t of arr) tf.set(t, (tf.get(t) || 0) + weight);
      };
      addWeighted(topicTokens, 3.0);
      addWeighted(tagTokens, 2.5);
      addWeighted(bodyTokens, 1.0);

      let totalWeight = 0;
      for (const [term, w] of tf.entries()) {
        totalWeight += w;
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }

      return {
        doc,
        tf,
        len: totalWeight,
        phraseTags: [
          ...tagStrings.map((t) => t.toLowerCase()).filter((t) => t.includes(' ')),
          ...(doc.phrases || []).map((t) => t.toLowerCase())
        ]
      };
    });

    const N = prepared.length;
    const avgLen = prepared.reduce((acc, d) => acc + d.len, 0) / Math.max(1, N);
    const idf = new Map();
    for (const [term, df] of docFreq.entries()) {
      idf.set(term, Math.log(1 + (N - df + 0.5) / (df + 0.5)));
    }

    return { prepared, idf, avgLen, k1, b, tagVocab: Array.from(tagVocab) };
  }

  getInitialChips() {
    return QUESTION_POOLS[this.poolIndex % QUESTION_POOLS.length];
  }

  rotateChips() {
    this.poolIndex++;
    return QUESTION_POOLS[this.poolIndex % QUESTION_POOLS.length];
  }

  scoreDocuments(query) {
    const qLower = query.toLowerCase().trim();
    const baseTokens = tokenize(qLower);
    const expandedTokens = expandQueryTokens(baseTokens);
    const { prepared, idf, avgLen, k1, b, tagVocab } = this.index;

    // Include bounded fuzzy matches against known vocabulary tags
    const fuzzyPairs = [];
    for (const qt of baseTokens) {
      if (idf.has(qt) || qt.length < 4) continue;
      const maxDist = qt.length >= 7 ? 2 : 1;
      for (const vt of tagVocab) {
        if (editDistance(qt, vt, maxDist) <= maxDist) {
          fuzzyPairs.push({ term: vt, factor: 0.72 });
        }
      }
    }

    const scored = prepared.map((item) => {
      let score = 0;

      for (const qt of expandedTokens) {
        const tf = item.tf.get(qt) || 0;
        if (!tf) continue;
        const termIdf = idf.get(qt) || 0.4;
        const weight = baseTokens.includes(qt) ? 1.0 : 0.6;
        const denom = tf + k1 * (1 - b + b * (item.len / avgLen));
        score += weight * termIdf * ((tf * (k1 + 1)) / denom);
      }

      for (const fp of fuzzyPairs) {
        const tf = item.tf.get(fp.term) || 0;
        if (!tf) continue;
        const termIdf = idf.get(fp.term) || 0.4;
        const denom = tf + k1 * (1 - b + b * (item.len / avgLen));
        score += fp.factor * termIdf * ((tf * (k1 + 1)) / denom);
      }

      // Direct exact multi-word phrase or doc ID match bonus
      for (const phrase of item.phraseTags) {
        if (qLower.includes(phrase)) score += 3.8;
      }
      if (qLower.includes(item.doc.id.replace(/_/g, ' '))) {
        score += 3.2;
      }

      return { doc: item.doc, score };
    });

    scored.sort((a, b2) => b2.score - a.score);
    return scored;
  }

  findBestMatch(query) {
    const qLower = query.toLowerCase().trim();
    let ranked = this.scoreDocuments(qLower);

    // Coreference boost if question references prior topic ("it", "more", "why")
    const nonSmalltalkTop = ranked.find((r) => r.doc.id !== 'smalltalk');
    if (
      this.lastDocId &&
      COREF_CUES.test(qLower) &&
      (!nonSmalltalkTop || nonSmalltalkTop.score < 2.8)
    ) {
      const prevDoc = KNOWLEDGE_BASE.find((d) => d.id === this.lastDocId);
      if (prevDoc) {
        ranked = this.scoreDocuments(`${qLower} ${prevDoc.tags.slice(0, 4).join(' ')}`);
      }
    }

    // Prefer substantive topics over smalltalk when the user asked a real question alongside "hey/hi"
    const substantive = ranked.filter((r) => r.doc.id !== 'smalltalk');
    const bestSub = substantive[0];
    const secondSub = substantive[1];
    const topAll = ranked[0];

    if (bestSub && bestSub.score >= 2.2) {
      const isComparison = COMPARE_CUES.test(qLower);
      const shouldCompose =
        secondSub &&
        secondSub.score >= 3.2 &&
        (isComparison || secondSub.score >= bestSub.score * 0.62) &&
        bestSub.doc.id !== secondSub.doc.id;

      if (shouldCompose) {
        this.lastDocId = bestSub.doc.id;
        const b1 = bestSub.doc.bubbles.slice(0, 2);
        const b2 = secondSub.doc.bubbles.slice(0, 2);
        const followups = Array.from(
          new Set([...(bestSub.doc.followups || []), ...(secondSub.doc.followups || [])])
        ).slice(0, 3);

        return {
          mode: 'local-rag',
          topic: `${bestSub.doc.topic} + ${secondSub.doc.topic}`,
          confidence: Math.min(99, Math.round(74 + bestSub.score * 2.2)),
          contextIds: [bestSub.doc.id, secondSub.doc.id],
          bubbles: [...b1, ...b2].map((b) => resolveAgeTokens(b)),
          followups
        };
      }

      this.lastDocId = bestSub.doc.id;
      return {
        mode: 'local-bm25',
        topic: bestSub.doc.topic,
        confidence: Math.min(99, Math.round(68 + bestSub.score * 2.8)),
        contextIds: [bestSub.doc.id],
        bubbles: bestSub.doc.bubbles.map((b) => resolveAgeTokens(b)),
        followups: bestSub.doc.followups
      };
    }

    if (topAll && topAll.doc.id === 'smalltalk' && topAll.score >= 1.0) {
      return {
        mode: 'local-bm25',
        topic: topAll.doc.topic,
        confidence: 95,
        contextIds: ['smalltalk'],
        bubbles: topAll.doc.bubbles.map((b) => resolveAgeTokens(b)),
        followups: topAll.doc.followups
      };
    }

    return {
      mode: 'fallback',
      topic: GENERAL_FALLBACK.topic,
      confidence: 0,
      contextIds: [],
      bubbles: GENERAL_FALLBACK.bubbles.map((b) => resolveAgeTokens(b)),
      followups: GENERAL_FALLBACK.followups
    };
  }

  async tryRemoteAnswer(question, contextIds) {
    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1', ''].includes(window.location.hostname) &&
      !window.__TWIN_FORCE_REMOTE__;

    if (isLocalHost || this.remoteAvailable === false) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);

    try {
      const res = await fetch('/api/twin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          contextIds,
          history: this.history.slice(-8)
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      if (!data?.enabled || !Array.isArray(data.bubbles) || !data.bubbles.length) {
        if (['no-binding', 'disabled-by-flag', 'daily-budget'].includes(data?.reason)) {
          this.remoteAvailable = false;
        }
        return null;
      }

      this.remoteAvailable = true;
      return data;
    } catch {
      clearTimeout(timer);
      return null;
    }
  }

  skip() {
    this.skipRequested = true;
  }

  clearHistory() {
    this.history = [];
    this.lastDocId = null;
  }

  async ask(question, options = {}) {
    if (this.isProcessing) return;
    this.isProcessing = true;
    this.skipRequested = false;

    try {
      await this.runAsk(question, options);
    } catch (err) {
      // Self-healing: if anything in the answer pipeline throws (mobile
      // speech/rendering quirks), recover the dock instead of leaving it
      // frozen with isProcessing stuck on true.
      console.warn('twin: answer pipeline failed, recovering', err);
      this.skipRequested = true;
      this.callbacks.onTyping?.(false);
      this.callbacks.onTalking?.(false);
      try {
        this.callbacks.onBubble?.(GENERAL_FALLBACK.bubbles[0], 0, 1, true);
        this.callbacks.onDone?.(GENERAL_FALLBACK.followups, null);
      } catch { /* never re-throw from recovery */ }
    } finally {
      this.isProcessing = false;
    }
  }

  async sendEmailViaFormspree(draft) {
    if (typeof this.callbacks.sendEmail === 'function') {
      return await this.callbacks.sendEmail(draft);
    }
    const formData = new FormData();
    formData.append('name', draft.name);
    formData.append('email', draft.email);
    formData.append('subject', draft.subject);
    formData.append('message', draft.message);
    const res = await fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      body: formData,
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`formspree_${res.status}`);
    return { ok: true };
  }

  async handleEmailSendFlow(question) {
    if (CHAT_INJECTION_RE.test(question)) {
      return {
        mode: 'local-email',
        topic: 'Email Assistant',
        confidence: 90,
        bubbles: [
          "I can only forward straightforward contact messages to Yassin. Try the <button type='button' class='tw-link tw-open-contact'>contact form</button> if you'd like to reach him directly."
        ],
        followups: ["How do I hire or contact you?", "What are your main projects?", "What are your grades and honors?"]
      };
    }

    const draft = extractEmailDraft(question);
    if (!draft.email || !EMAIL_RE.test(draft.email)) {
      this.awaitingEmailDraft = true;
      return {
        mode: 'local-email',
        topic: 'Email Assistant · Needs Address',
        confidence: 95,
        bubbles: [
          "I can send that directly to Yassin's inbox — just reply with <strong>your email address</strong> and what you'd like to say (name and subject are optional).",
          "For example: <em>\"My name is Sara, sara@company.com — tell Yassin we'd love to discuss an internship.\"</em> Or <button type='button' class='tw-link tw-open-contact'>open contact form</button>."
        ],
        followups: ["How do I hire or contact you?", "What are your main projects?", "What roles are you open to?"]
      };
    }

    if (!draft.message || draft.message.length < 6) {
      this.awaitingEmailDraft = true;
      return {
        mode: 'local-email',
        topic: 'Email Assistant · Needs Message',
        confidence: 95,
        bubbles: [
          `Got <strong>${escapeHtmlSafe(draft.email)}</strong> — include a short note about what you'd like me to tell Yassin, and I'll send it right away.`
        ],
        followups: ["How do I hire or contact you?", "What are your main projects?", "What programming languages do you know?"]
      };
    }

    const now = Date.now();
    if (this.sessionEmailsSent >= 2 || (this.lastEmailSentAt && now - this.lastEmailSentAt < 30_000)) {
      this.awaitingEmailDraft = false;
      return {
        mode: 'local-email',
        topic: 'Email Cooldown',
        confidence: 95,
        bubbles: [
          "To keep Yassin's inbox spam-free, quick chat emails are limited. Feel free to use the <button type='button' class='tw-link tw-open-contact'>contact form</button> or <a href='mailto:yassinraggab@gmail.com' class='tw-link'>yassinraggab@gmail.com</a> directly."
        ],
        followups: ["What are your main projects?", "What programming languages do you know?", "How do I hire or contact you?"]
      };
    }

    try {
      await this.sendEmailViaFormspree(draft);
      this.awaitingEmailDraft = false;
      this.lastEmailSentAt = Date.now();
      this.sessionEmailsSent += 1;
      return {
        mode: 'formspree-email',
        topic: 'Email Sent',
        confidence: 100,
        bubbles: [
          `Message sent straight to Yassin's inbox.`,
          `<strong>From:</strong> ${escapeHtmlSafe(draft.name)} (${escapeHtmlSafe(draft.email)})<br><strong>Subject:</strong> ${escapeHtmlSafe(draft.subject)}<br><strong>Message:</strong> ${escapeHtmlSafe(draft.message)}`
        ],
        followups: ["What are your main projects?", "Which live projects can I test right now?", "What programming languages do you know?"]
      };
    } catch {
      this.awaitingEmailDraft = false;
      return {
        mode: 'local-email-error',
        topic: 'Email Delivery Issue',
        confidence: 80,
        bubbles: [
          "Couldn't deliver automatically right now — you can send it via the <button type='button' class='tw-link tw-open-contact'>contact form</button> or email <a href='mailto:yassinraggab@gmail.com' class='tw-link'>yassinraggab@gmail.com</a> directly."
        ],
        followups: ["How do I hire or contact you?", "What are your main projects?"]
      };
    }
  }

  async runAsk(question, options = {}) {
    const isVoice = Boolean(options?.voice);
    this.callbacks.onStart?.(question);
    if (!this.callbacks.onBubble || !this.callbacks.onDone) {
      // Missing critical callbacks: bail out cleanly rather than half-run.
      throw new Error('twin: missing onBubble/onDone callbacks');
    }

    const wantsEmail =
      isEmailSendIntent(question) ||
      (this.awaitingEmailDraft && (EMAIL_RE.test(question) || !/\?/.test(question) && question.trim().length > 8));

    if (wantsEmail) {
      if (!this.skipRequested) this.callbacks.onTyping?.(true);
      const emailResponse = await this.handleEmailSendFlow(question);
      this.callbacks.onSource?.(emailResponse);
      this.callbacks.onTyping?.(false);
      this.callbacks.onTalking?.(true);
      this.callbacks.onReplyReady?.(emailResponse, { voice: isVoice });
      for (let i = 0; i < emailResponse.bubbles.length; i++) {
        this.callbacks.onBubble?.(emailResponse.bubbles[i], i, emailResponse.bubbles.length, true);
      }
      this.callbacks.onScroll?.();
      this.callbacks.onTalking?.(false);
      this.isProcessing = false;
      this.callbacks.onDone?.(emailResponse.followups, emailResponse);
      return;
    }

    this.awaitingEmailDraft = false;
    const localMatch = this.findBestMatch(question);

    if (!this.skipRequested) {
      this.callbacks.onTyping?.(true);
    }

    const remotePromise = this.tryRemoteAnswer(question, localMatch.contextIds);
    const minThinkDelay = (this.skipRequested || isVoice) ? Promise.resolve() : sleep(240);
    const [remoteData] = await Promise.all([remotePromise, minThinkDelay]);

    const response = remoteData
      ? {
          mode: 'workers-ai',
          topic: `${localMatch.topic} · Workers AI`,
          confidence: localMatch.confidence,
          bubbles: remoteData.bubbles.map((b) => resolveAgeTokens(b)),
          followups: localMatch.followups
        }
      : localMatch;

    this.callbacks.onSource?.(response);
    this.callbacks.onTyping?.(false);
    this.callbacks.onTalking?.(true);
    this.callbacks.onReplyReady?.(response, { voice: isVoice });

    const wordStepDelay = isVoice ? 8 : 20;
    const wordBatch = isVoice ? 3 : 2;
    const interBubbleCap = isVoice ? 80 : 320;
    const talkStartAt = Date.now();
    let totalWordsStreamed = 0;
    let lastSpeechCueAt = 0;
    let stoppedSilentMouth = false;

    for (let i = 0; i < response.bubbles.length; i++) {
      const fullHtml = response.bubbles[i];

      if (this.skipRequested) {
        this.callbacks.onBubble?.(fullHtml, i, response.bubbles.length, true);
        continue;
      }

      const targetEl = this.callbacks.onBubble?.('', i, response.bubbles.length, false);
      if (targetEl) {
        const chunks = tokenizeHtmlChunks(fullHtml);
        let built = '';
        let recentSpeech = '';
        let wordCount = 0;

        for (let c = 0; c < chunks.length; c++) {
          if (this.skipRequested) {
            targetEl.innerHTML = fullHtml;
            break;
          }
          built += chunks[c];
          if (!chunks[c].startsWith('<')) {
            recentSpeech += chunks[c];
            wordCount++;
            totalWordsStreamed++;
            if (wordCount % wordBatch === 0 || c === chunks.length - 1) {
              targetEl.innerHTML = built;
              const now = Date.now();
              if (!isVoice && !stoppedSilentMouth && (totalWordsStreamed > 12 || now - talkStartAt > 2200)) {
                stoppedSilentMouth = true;
                this.callbacks.onTalking?.(false);
              }
              if (!stoppedSilentMouth && recentSpeech.trim() && now - lastSpeechCueAt >= 240) {
                lastSpeechCueAt = now;
                this.callbacks.onSpeechChunk?.(recentSpeech);
                recentSpeech = '';
              }
              this.callbacks.onScroll?.();
              await sleep(wordStepDelay);
            }
          }
        }
        targetEl.innerHTML = fullHtml;
        this.callbacks.onScroll?.();
      } else {
        this.callbacks.onBubble?.(fullHtml, i, response.bubbles.length, false);
      }

      if (i < response.bubbles.length - 1 && !this.skipRequested) {
        await sleep(Math.min(interBubbleCap, Math.max(isVoice ? 35 : 150, stripHtml(fullHtml).length * (isVoice ? 0.8 : 2.4))));
      }
    }

    this.history.push(
      { role: 'user', content: question },
      { role: 'assistant', content: response.bubbles.map(stripHtml).join(' ') }
    );
    if (this.history.length > 8) this.history = this.history.slice(-8);

    this.callbacks.onTalking?.(false);
    this.callbacks.onTyping?.(false);
    this.isProcessing = false;
    this.callbacks.onDone?.(response.followups || GENERAL_FALLBACK.followups, response);
  }
}
