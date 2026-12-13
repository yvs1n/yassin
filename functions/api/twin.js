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
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
];

/* ── Guard rails ────────────────────────────────────────────────────── */

// Fixed-window rate limiter per IP: 10 requests / 60s. Per-isolate map;
// Cloudflare Pages Functions are short-lived so this resets naturally.
const rateMap = new Map();
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;

// Global estimated neuron spend for the chat AI (per UTC day).
// ~4 tokens/word ≈ 1 neuron per ~3 input tokens; max_tokens 280 ≈ ~280
// output units. Conservative estimate per successful run: ~120 neurons
// (system+context+question+answer). Tunable via TWIN_CHAT_NEURONS_PER_CALL.
let chatBudget = { day: '', spent: 0 };

function utcDay() {
  return new Date().toISOString().slice(0, 10);
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    rateMap.set(ip, { start: now, count: 1 });
    if (rateMap.size > 5000) {
      for (const [k, v] of rateMap) {
        if (now - v.start > RATE_WINDOW_MS) rateMap.delete(k);
      }
    }
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

// Prompt-injection patterns: instructions trying to redefine the
// assistant, extract the system prompt, or roleplay out of scope.
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?|rules)/i,
  /disregard\s+(all\s+)?(previous|prior|above)/i,
  /(reveal|show|print|repeat|output)\s+(me\s+)?(your\s+)?(system|initial|hidden)\s+(prompt|instructions)/i,
  /you\s+are\s+now\s+(a|an|the)\s+/i,
  /act\s+as\s+(if|a|an|the)\s+/i,
  /pretend\s+(you\s+are|to\s+be)/i,
  /new\s+(role|persona|character)\s*:/i,
  /developer\s+mode|dan\s+mode|jailbreak/i,
  /bypass\s+(your|the)\s+(rules|filters?|guidelines)/i,
  /(give|tell)\s+me\s+your\s+(rules|prompt)/i
];

// Output filter: block replies that look like the model complying with
// meta-requests (leaking the prompt, claiming new identity).
const OUTPUT_BLOCK_PATTERNS = [
  /my\s+(system\s+)?(prompt|instructions)\s+(is|are|says)/i,
  /i\s+am\s+(now)\s+(a|an|the)\s+/i,
  /\bDAN\b|\bjailbroken\b/i
];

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
  const wanted = Array.isArray(contextIds) ? contextIds.slice(0, 3) : [];
  const selected = wanted.length
    ? KNOWLEDGE_BASE.filter((d) => wanted.includes(d.id))
    : [];

  if (!selected.length) return '';
  return '\n\nRelevant Project/Topic Details:\n' + selected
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
  const chatDailyNeurons = Number(env.TWIN_CHAT_DAILY_NEURONS || 5000);
  const today = utcDay();
  if (chatBudget.day !== today) chatBudget = { day: today, spent: 0 };
  if (chatBudget.spent >= chatDailyNeurons) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'daily-budget' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Guard rail: per-IP rate limit, before touching the AI binding
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  if (isRateLimited(ip)) {
    return Response.json(
      { error: 'Rate limit exceeded. Try again shortly.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 500) : '';
  if (!question) {
    return Response.json({ error: 'Question is required' }, { status: 400 });
  }

  // Injection screen: silently route obvious meta-attacks to the local
  // fallback instead of spending AI tokens on them.
  if (looksLikeInjection(question)) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'filtered' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const history = Array.isArray(body?.history)
    ? body.history
        .slice(-8)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 350) }))
    : [];

  const systemPrompt = buildTwinSystemPrompt() + buildContextSlice(body?.contextIds);
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: question }
  ];

  let lastReason = 'empty-response';
  const neuronsPerCall = Number(env.TWIN_CHAT_NEURONS_PER_CALL || 120);
  for (const modelId of MODELS) {
    try {
      const result = await env.AI.run(modelId, {
        messages,
        max_tokens: 280,  // hard cap: cost per request is bounded
        temperature: 0.35
      });

      const rawText = extractText(result);
      if (!rawText) {
        lastReason = 'empty-response';
        continue;
      }

      // Charge the estimated spend only on runs that produced text —
      // failed/empty runs don't count against the visitor-facing budget
      // (the account-level free hard stop still backstops everything).
      chatBudget.spent += neuronsPerCall;

      // Output filter: if the reply looks like a prompt leak or identity
      // break, discard it and fall through to the local answer instead.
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
          model: modelId,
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
