// Proxy verso l'API di Claude: la chiave resta segreta su Cloudflare.
const MAX_PER_HOUR = 60; // domande per visitatore all'ora

export async function onRequestPost({ request, env }) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "ANTHROPIC_API_KEY mancante" }, 500);
  const ip = request.headers.get("cf-connecting-ip") || "anon";
  if (env.BESA_KV) {
    const k = "rl:" + ip + ":" + Math.floor(Date.now() / 3600000);
    const n = Number(await env.BESA_KV.get(k)) || 0;
    if (n >= MAX_PER_HOUR) return json({ error: "rate_limited" }, 429);
    await env.BESA_KV.put(k, String(n + 1), { expirationTtl: 3700 });
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad json" }, 400); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-40) : [];
  if (!messages.length || JSON.stringify(messages).length > 200000) return json({ error: "bad request" }, 400);
  const tools = Array.isArray(body.tools) ? body.tools.slice(0, 32) : [];
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: env.MODEL || "claude-haiku-5-5",
      max_tokens: 2048,
      messages,
      ...(tools.length ? { tools } : {}),
    }),
  });
  const data = await r.json();
  if (!r.ok) return json({ error: (data.error && data.error.type) || "upstream" }, r.status === 429 ? 429 : 502);
  return json({ content: data.content, stop_reason: data.stop_reason });
}

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
