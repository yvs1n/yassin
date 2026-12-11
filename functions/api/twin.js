/**
 * Cloudflare Pages Function: /api/twin
 * Optional Workers AI endpoint for Yassin Ragab's Digital Twin.
 * Returns { enabled: false } cleanly with HTTP 200 when no AI binding is configured,
 * so the client BM25/composition engine takes over with zero console errors.
 */

import { KNOWLEDGE_BASE, TWIN_SYSTEM_PROMPT } from '../../data/twin-knowledge.js';

const MODELS = [
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
];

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
    .map((doc) => `[${doc.topic}]\n${doc.bubbles.map(stripHtml).join(' ')}`)
    .join('\n\n');
}

export async function onRequestPost({ request, env }) {
  if (!env || !env.AI) {
    return Response.json(
      { enabled: false, mode: 'local-bm25', reason: 'no-binding' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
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

  const history = Array.isArray(body?.history)
    ? body.history
        .slice(-8)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 350) }))
    : [];

  const systemPrompt = TWIN_SYSTEM_PROMPT + buildContextSlice(body?.contextIds);
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: question }
  ];

  let lastReason = 'empty-response';
  for (const modelId of MODELS) {
    try {
      const result = await env.AI.run(modelId, {
        messages,
        max_tokens: 280,
        temperature: 0.35
      });

      const rawText = extractText(result);
      if (!rawText) {
        lastReason = 'empty-response';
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
