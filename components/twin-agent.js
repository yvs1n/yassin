/**
 * AI assistant conversational engine
 * Hybrid client-side BM25 + fuzzy edit-distance retrieval, synonym/stem normalization,
 * multi-turn coreference, multi-topic answer synthesis, and optional Cloudflare Workers AI (/api/twin).
 */

import { QUESTION_POOLS, KNOWLEDGE_BASE, GENERAL_FALLBACK, resolveAgeTokens } from '../data/twin-knowledge.js?v=48';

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
    const timer = setTimeout(() => controller.abort(), 5500);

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

  async runAsk(question, options = {}) {
    const isVoice = Boolean(options?.voice);
    this.callbacks.onStart?.(question);
    if (!this.callbacks.onBubble || !this.callbacks.onDone) {
      // Missing critical callbacks: bail out cleanly rather than half-run.
      throw new Error('twin: missing onBubble/onDone callbacks');
    }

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
            if (wordCount % wordBatch === 0 || c === chunks.length - 1) {
              targetEl.innerHTML = built;
              if (recentSpeech.trim()) {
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
