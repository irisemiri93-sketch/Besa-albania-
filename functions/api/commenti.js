import { json, isAdmin } from "./_shared.js";

const KEY = "commenti", MAX_KEEP = 500, MAX_PER_HOUR = 5;
export const loadC = async env => JSON.parse((await env.BESA_KV.get(KEY)) || "[]");
export const saveC = (env, rows) => env.BESA_KV.put(KEY, JSON.stringify(rows));

// Solo la proprietaria legge i commenti.
export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  return json(await loadC(env));
}

// Chiunque può lasciare un commento (max 5 all'ora per visitatore).
export async function onRequestPost({ request, env }) {
  const d = await request.json().catch(() => ({}));
  if (d.sito) return json({ ok: true }); // campo trappola per i bot
  const testo = String(d.testo || "").trim().slice(0, 1000);
  if (testo.length < 2) return json({ error: "empty" }, 400);
  const ip = request.headers.get("cf-connecting-ip") || "anon";
  const k = "rlc:" + ip;
  const n = Number(await env.BESA_KV.get(k)) || 0;
  if (n >= MAX_PER_HOUR) return json({ error: "rate_limited" }, 429);
  await env.BESA_KV.put(k, String(n + 1), { expirationTtl: 3700 });
  const row = {
    id: crypto.randomUUID(),
    nome: String(d.nome || "").trim().slice(0, 60),
    contatto: String(d.contatto || "").trim().slice(0, 80),
    testo,
    lingua: String(d.lingua || "").slice(0, 5),
    data: new Date().toISOString(),
  };
  const rows = await loadC(env);
  rows.unshift(row);
  await saveC(env, rows.slice(0, MAX_KEEP));
  return json({ ok: true }, 201);
}
