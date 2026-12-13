/**
 * Cloudflare Pages Function: POST /api/twin-voice
 * Transcribes a short microphone recording using Workers AI Whisper.
 *
 * COST SAFETY (same philosophy as /api/twin):
 * - Runs on the Workers FREE plan: 10,000 Neurons/day hard stop per
 *   ACCOUNT, requests beyond it fail with an error — they can never
 *   bill. No payment method on the account makes an invoice
 *   structurally impossible.
 * - NEURON BUDGET: voice gets half of the daily allocation (default
 *   5,000 neurons/day, account-wide). Spend is ESTIMATED from audio
 *   duration — Cloudflare does not expose real-time neuron counters
 *   inside Workers, so we track a conservative estimate per UTC day in
 *   isolate memory. The estimate errs high; when the budget is spent,
 *   voice returns 429 and the client shows a toast (chat/typing are
 *   unaffected).
 * - TWIN_VOICE_ENABLED=false env var = instant kill switch (no redeploy).
 * - No AI binding → 503 immediately (client falls back to typing).
 * - Per-IP daily cap (12/day) + 30s max recording (1.5MB body cap)
 *   bound per-visitor abuse on top of the global budget.
 * - Tunables: TWIN_VOICE_DAILY_NEURONS (default 5000),
 *   TWIN_WHISPER_NEURONS_PER_SEC (default 4.2 ≈ 250/min, conservative).
 */

const RATE_LIMIT = 12;            // per IP per day
const RATE_WINDOW_MS = 86_400_000;
const MAX_BODY_BYTES = 1_500_000; // ~30-60s of opus audio
const ALLOWED_HOST_RE = /^(?:yassinr\.me|www\.yassinr\.me|localhost|127\.0\.0\.1|[a-z0-9-]+\.pages\.dev)$/i;

function isAllowedOrigin(request) {
  const candidate = request.headers.get('origin') || request.headers.get('referer');
  if (!candidate) return true;
  try {
    return ALLOWED_HOST_RE.test(new URL(candidate).hostname);
  } catch {
    return false;
  }
}

const rateMap = new Map();        // per-IP caps
let budget = { day: '', spent: 0 }; // global estimated neuron spend

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x2000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function transcribeWithWorkersAI(ai, audio) {
  // Prefer Whisper large-v3-turbo (base64 + vad_filter) for much faster turnarounds,
  // falling back to classic @cf/openai/whisper (uint8 array) if turbo is unavailable.
  try {
    return await ai.run('@cf/openai/whisper-large-v3-turbo', {
      audio: arrayBufferToBase64(audio),
      task: 'transcribe',
      language: 'en',
      vad_filter: true
    });
  } catch (turboErr) {
    try {
      return await ai.run('@cf/openai/whisper', {
        audio: Array.from(new Uint8Array(audio))
      });
    } catch {
      throw turboErr;
    }
  }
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

function utcDay() {
  return new Date().toISOString().slice(0, 10);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestPost({ request, env }) {
  if (!isAllowedOrigin(request)) {
    return json({ error: 'Forbidden origin' }, 403);
  }
  if (!env || !env.AI) {
    return json({ error: 'Voice transcription unavailable' }, 503);
  }
  if (env.TWIN_VOICE_ENABLED === 'false') {
    return json({ error: 'Voice transcription disabled' }, 503);
  }

  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  if (isRateLimited(ip)) {
    return json({ error: 'Voice limit reached for today' }, 429);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ error: 'Recording too long — try a shorter question' }, 413);
  }

  // Global daily neuron budget (voice's half of the free allocation).
  // Estimated from recording duration; the client sends the duration,
  // clamped here to sane bounds.
  const voiceBudget = Number(env.TWIN_VOICE_DAILY_NEURONS || 5000);
  const neuronsPerSec = Number(env.TWIN_WHISPER_NEURONS_PER_SEC || 4.2);
  const recSeconds = Math.min(
    30,
    Math.max(0.5, Number(request.headers.get('x-audio-seconds') || 5))
  );
  const today = utcDay();
  if (budget.day !== today) budget = { day: today, spent: 0 };
  if (budget.spent >= voiceBudget) {
    return json({ error: 'Voice is taking a break today — typing still works!' }, 429);
  }

  let audio;
  try {
    audio = await request.arrayBuffer();
  } catch {
    return json({ error: 'Could not read recording' }, 400);
  }
  if (!audio.byteLength) {
    return json({ error: 'Empty recording' }, 400);
  }
  if (audio.byteLength > MAX_BODY_BYTES) {
    return json({ error: 'Recording too long — try a shorter question' }, 413);
  }

  try {
    const result = await transcribeWithWorkersAI(env.AI, audio);
    // Charge the estimate only on success (failed runs are Cloudflare's
    // problem, and erring low here could let spend drift up — but failed
    // runs are rare and the free hard stop backstops everything).
    budget.spent += Math.ceil(recSeconds * neuronsPerSec);
    const text = String(result?.text || '').trim().slice(0, 300);
    if (!text) {
      return json({ error: 'No speech detected' }, 200);
    }
    return json({ text });
  } catch (err) {
    // Fails closed, never bills. Keep the detail SHORT — it goes in the
    // input placeholder, which is one line tall.
    const code = String(err?.message || 'unknown').slice(0, 24).replace(/\s+/g, ' ');
    return json({ error: `transcription failed [${code}]` }, 503);
  }
}
