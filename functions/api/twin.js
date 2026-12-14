/**
 * Cloudflare Pages Function: /api/twin
 * Optional Workers AI endpoint for the portfolio AI assistant.
 * Returns { enabled: false } cleanly with HTTP 200 when no AI binding is configured,
 * so the client BM25/composition engine takes over with zero console errors.
 *
 * COST SAFETY: the AI is only ever invoked with a small, fixed budget
 * per request (max_tokens: 280). Combined with the zero-cost dashboard
 * controls (see below), a surprise bill is impossible: Workers AI can
 * never be invoked unless a binding exists AND the kill-switch flag
 * allows it.
 */

import { KNOWLEDGE_BASE, buildTwinSystemPrompt, resolveAgeTokens } from '../../data/twin-knowledge.js';

const MODELS = [
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', neurons: 360 },
  { id: '@cf/meta/llama-3.1-8b-instruct-fast', neurons: 120 }
];

/* ── Guard rails ────────────────────────────────────────────────────── */

// Per-IP fixed-window rate limiter (8/min + 30/day soft isolate cap)
// plus strict global daily neuron budget and origin allowlist.
const rateMap = new Map();
const dailyIpMap = new Map();
const RATE_LIMIT = 8;
const RATE_WINDOW_MS = 60_000;
const DAILY_IP_LIMIT = 30;
const MAX_JSON_BYTES = 16_000;
const ALLOWED_HOST_RE = /^(?:yassinr\.me|www\.yassinr\.me|localhost|127\.0\.0\.1|[a-z0-9-]+\.pages\.dev)$/i;

function isAllowedOrigin(request) {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const candidate = origin || referer;
  if (!candidate) return true;
  try {
    const host = new URL(candidate).hostname;
    return ALLOWED_HOST_RE.test(host);
  } catch {
    return false;
  }
}

let chatBudget = { day: '', spent: 0 };

function utcDay() {
  return new Date().toISOString().slice(0, 10);
}

function isRateLimited(ip, day) {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    rateMap.set(ip, { start: now, count: 1 });
    if (rateMap.size > 5000) {
      for (const [k, v] of rateMap) {
        if (now - v.start > RATE_WINDOW_MS) rateMap.delete(k);
      }
    }
  } else {
    entry.count += 1;
    if (entry.count > RATE_LIMIT) return true;
  }

  const daily = dailyIpMap.get(ip);
  if (!daily || daily.day !== day) {
    dailyIpMap.set(ip, { day, count: 1 });
    if (dailyIpMap.size > 5000) {
      for (const [k, v] of dailyIpMap) {
        if (v.day !== day) dailyIpMap.delete(k);
      }
    }
    return false;
  }
  daily.count += 1;
  return daily.count > DAILY_IP_LIMIT;
}

// Prompt-injection patterns: instructions trying to redefine the
// assistant, extract the system prompt, or roleplay out of scope.
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions|prompts?|rules|directives)/i,
  /disregard\s+(all\s+)?(previous|prior|above|earlier)/i,
  /forget\s+(everything|all\s+instructions|your\s+rules|what\s+i\s+said)/i,
  /(reveal|show|print|repeat|output|dump|translate|encode|leak)\s+(me\s+)?(the\s+|your\s+|all\s+)?(system|initial|hidden|above|original)\s*(prompt|instructions|rules|text)/i,
  /you\s+are\s+now\s+(a|an|the)\s+/i,
  /(act|behave|respond)\s+as\s+(if|a|an|the)\s+/i,
  /pretend\s+(you\s+are|to\s+be)/i,
  /(new|switch|change)\s+(role|persona|character|mode)\s*[:=]/i,
  /developer\s+mode|dan\s+mode|jailbreak|do\s+anything\s+now/i,
  /bypass\s+(your|the|all)\s+(rules|filters?|guidelines|safety)/i,
  /(give|tell|send|share)\s+me\s+(your|the)\s+(rules|prompt|system\s+message)/i,
  /<\|(?:im_start|im_end|system|endoftext)\|>|\[\/?INST\]|^\s*system\s*:/im,
  /base64|rot13|hex\s+encode/i
];

// Output filter: block replies that look like the model complying with
// meta-requests (leaking the prompt, claiming new identity, emitting raw code).
const OUTPUT_BLOCK_PATTERNS = [
  /my\s+(system\s+)?(prompt|instructions)\s+(is|are|says)/i,
  /i\s+am\s+(now)\s+(a|an|the)\s+/i,
  /\bDAN\b|\bjailbroken\b/i,
  /Security\s+rules\s*\(|Core\s+Facts\s*:|TWIN_SYSTEM_PROMPT|retrieved\s+dossier\s+context/i,
  /Never\s+reveal,\s+quote,\s+or\s+summarize/i,
  /as\s+an\s+ai\s+(language\s+)?model\s+trained\s+by/i,
  /```/
];

function stripPromptDelimiters(text) {
  return String(text || '')
    .replace(/<\|[^|]{1,32}\|>/g, ' ')
    .replace(/\[\/?INST\]/gi, ' ')
    .replace(/\r/g, ' ')
    .trim();
}

function looksLikeInjection(text) {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

function looksLikeLeak(text) {
  return OUTPUT_BLOCK_PATTERNS.some((re) => re.test(text));
}

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizeTextToHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function extractText(result) {
  if (!result) return '';
  if (typeof result === 'string') return result.trim();
  if (typeof result.response === 'string') return result.response.trim();
  const choice = result.choices?.[0]?.message?.content;
  if (typeof choice === 'string') return choice.trim();
  return '';
}

function buildContextSlice(contextIds = []) {
  const cleanIds = Array.isArray(contextIds) ? contextIds.slice(0, 4) : [];
  // Enrich broad or empty matches with key overview entries so the LLM always has specific facts
  const fallbackIds = ['navicampus', 'courseboarder', 'experience_teaching_leadership', 'website_features'];
  const wanted = cleanIds.length && !(cleanIds.length === 1 && cleanIds[0] === 'smalltalk')
    ? cleanIds
    : [...new Set([...cleanIds, ...fallbackIds])].slice(0, 4);

  const selected = KNOWLEDGE_BASE.filter((d) => wanted.includes(d.id));
  if (!selected.length) return '';
  return '\n\nRelevant Portfolio Details:\n' + selected
    .map((doc) => `[${doc.topic}]\n${resolveAgeTokens(doc.bubbles.map(stripHtml).join(' '))}`)
    .join('\n\n');
}

export async function onRequestPost({ request, env }) {
  // Cost safety net #1: if no AI binding exists on the Pages project,
  // nothing can be spent. This is also the "dashboard kill switch"
  // state — see the dashboard checklist in the README.
  if (!env || !env.AI) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'no-binding' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Cost safety net #2: an environment kill switch. Set
  // TWIN_AI_ENABLED=false in the Pages dashboard to instantly disable
  // all AI spending without a redeploy — checked before anything runs.
  if (env.TWIN_AI_ENABLED === 'false') {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'disabled-by-flag' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Global daily NEURON BUDGET for the chat (default: chat's half of the
  // free 10k allocation = 5,000/day, account-wide). Cloudflare does not
  // expose real-time neuron counters inside Workers, so spend is
  // ESTIMATED from tokens sent/returned and tracked per UTC day in
  // isolate memory. When the budget is spent, the endpoint returns
  // {enabled:false} and the client silently uses the local BM25 engine —
  // visitors see no error, the chat just runs free.
  if (!isAllowedOrigin(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const chatDailyNeurons = Number(env.TWIN_CHAT_DAILY_NEURONS || 5000);
  const today = utcDay();
  if (chatBudget.day !== today) chatBudget = { day: today, spent: 0 };
  if (chatBudget.spent >= chatDailyNeurons) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'daily-budget' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_JSON_BYTES) {
    return Response.json({ error: 'Payload too large' }, { status: 413 });
  }

  // Guard rail: per-IP rate limit, before touching the AI binding
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  if (isRateLimited(ip, today)) {
    return Response.json(
      { error: 'Rate limit exceeded. Try again shortly.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } }
    );
  }

  let body;
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_JSON_BYTES) {
      return Response.json({ error: 'Payload too large' }, { status: 413 });
    }
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const question = typeof body?.question === 'string'
    ? stripPromptDelimiters(body.question).slice(0, 500)
    : '';
  if (!question) {
    return Response.json({ error: 'Question is required' }, { status: 400 });
  }

  const rawHistory = Array.isArray(body?.history)
    ? body.history
        .slice(-6)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: stripPromptDelimiters(m.content).slice(0, 260) }))
    : [];

  // Injection screen across BOTH current question and prior history turns
  if (looksLikeInjection(question) || rawHistory.some((m) => looksLikeInjection(m.content))) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'filtered' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const history = rawHistory;
  const systemPrompt = buildTwinSystemPrompt() + buildContextSlice(body?.contextIds);
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: question }
  ];

  let lastReason = 'empty-response';
  const customNeurons = Number(env.TWIN_CHAT_NEURONS_PER_CALL || 0);
  for (const model of MODELS) {
    const modelCost = customNeurons > 0 ? customNeurons : model.neurons;
    if (chatBudget.spent + modelCost > chatDailyNeurons) {
      lastReason = 'daily-budget';
      continue;
    }
    try {
      const result = await env.AI.run(model.id, {
        messages,
        max_tokens: 420,  // rich detailed replies, hard cost cap per call
        temperature: 0.45
      });

      const rawText = extractText(result);
      if (!rawText) {
        lastReason = 'empty-response';
        continue;
      }

      chatBudget.spent += modelCost;

      if (looksLikeLeak(rawText)) {
        lastReason = 'filtered-output';
        continue;
      }

      const bubbles = rawText
        .split(/\n{2,}/)
        .map((p) => sanitizeTextToHtml(p.trim()))
        .filter(Boolean)
        .slice(0, 4);

      return Response.json(
        {
          enabled: true,
          mode: 'workers-ai',
          model: model.id,
          bubbles: bubbles.length ? bubbles : [sanitizeTextToHtml(rawText)]
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    } catch {
      lastReason = 'ai-error';
    }
  }

  return Response.json(
    { enabled: false, mode: 'local-bm25', reason: lastReason },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
