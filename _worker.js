const KV_KEY = 'scripts_list';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/scripts') {
      if (request.method === 'GET') {
        return handleGet(env);
      }
      if (request.method === 'POST') {
        return handlePost(request, env);
      }
      return json({ error: 'Method not allowed' }, 405);
    }
    return env.ASSETS.fetch(request);
  }
};

async function handleGet(env) {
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

async function handlePost(request, env) {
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
