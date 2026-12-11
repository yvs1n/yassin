/**
 * Cloudflare Pages Function: POST /api/twin-voice
 * Transcribes a short microphone recording using Workers AI Whisper.
 *
 * COST SAFETY (same philosophy as /api/twin):
 * - Runs on the Workers FREE plan: 10,000 Neurons/day hard stop, requests
 *   beyond it fail with an error — they can never bill. No payment method
 *   on the account makes an invoice structurally impossible.
 * - TWIN_VOICE_ENABLED=false env var = instant kill switch (no redeploy).
 * - No AI binding → 503 immediately (client falls back to typing).
 * - Per-IP daily cap (12/day) + 30s max recording (enforced client-side,
 *   ~1.5MB body cap here) bound the neuron cost to a small fraction of
 *   the free daily allocation.
 * - No prompt-injection surface: the audio is transcribed to text and the
 *   text goes through the same client guards as typed input.
 */

const RATE_LIMIT = 12;          // per IP per day
const RATE_WINDOW_MS = 86_400_000;
const MAX_BODY_BYTES = 1_500_000; // ~30-60s of opus audio

const rateMap = new Map();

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

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestPost({ request, env }) {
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
  if (!contentLength || contentLength > MAX_BODY_BYTES) {
    return json({ error: 'Recording too long — try a shorter question' }, 413);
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

  try {
    const result = await env.AI.run('@cf/openai/whisper', {
      audio: new Uint8Array(audio)
    });
    const text = String(result?.text || '').trim().slice(0, 300);
    if (!text) {
      return json({ error: 'No speech detected — try again' }, 200);
    }
    return json({ text });
  } catch {
    // Includes the free-allocation-exhausted case: fails closed, never bills.
    return json({ error: 'Transcription failed — try again shortly' }, 503);
  }
}
