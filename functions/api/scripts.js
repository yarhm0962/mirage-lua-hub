// Cloudflare Pages Function: GET/POST /api/scripts
// Backed by a Workers KV namespace bound as SCRIPTS_KV (see setup notes).
// This is what makes uploaded scripts visible to every visitor instead of
// only the browser that uploaded them.

const KV_KEY = 'scripts_list';

export async function onRequestGet(context) {
  const { env } = context;

  if (!env.SCRIPTS_KV) {
    return json({ error: 'SCRIPTS_KV binding not configured' }, 500);
  }

  const stored = await env.SCRIPTS_KV.get(KV_KEY);
  if (!stored) {
    return json({ scripts: null });
  }

  try {
    const scripts = JSON.parse(stored);
    return json({ scripts });
  } catch (e) {
    return json({ scripts: null });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env.SCRIPTS_KV) {
    return json({ error: 'SCRIPTS_KV binding not configured' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  if (!Array.isArray(body.scripts)) {
    return json({ error: '"scripts" must be an array' }, 400);
  }

  // Basic sanity cap so a single client can't blow up KV storage.
  if (body.scripts.length > 5000) {
    return json({ error: 'Too many scripts' }, 400);
  }

  await env.SCRIPTS_KV.put(KV_KEY, JSON.stringify(body.scripts));
  return json({ ok: true });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
