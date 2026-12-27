import { json, isAdmin } from "./_shared.js";

// Ogni visita è una chiave a sé ("v:<giorno>:<n|r>:<id casuale>", n = prima volta, r = ritorno):
// così due visite nello stesso momento non si sovrascrivono. Nessun IP e nessun dato personale.
// I giorni conclusi vengono sommati in "visite" quando la proprietaria apre l'area riservata.
const KEY = "visite", TTL = 400 * 86400, MAX_PER_HOUR = 200; // alto: molti telefoni condividono lo stesso IP
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
const giorno = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const piu = (g, n) => new Date(Date.parse(g + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

// Freno agli abusi solo in memoria: non consuma scritture del KV e non salva l'IP.
let ora = 0, conta = new Map();
function troppe(ip) {
  const h = Math.floor(Date.now() / 3600000);
  if (h !== ora) { ora = h; conta = new Map(); }
  const n = (conta.get(ip) || 0) + 1;
  conta.set(ip, n);
  return n > MAX_PER_HOUR;
}

// Il browser la chiama una volta al giorno. Un errore qui non deve mai disturbare chi visita.
export async function onRequestPost({ request, env }) {
  const no = () => json({ ok: false });
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return no();
  if (BOT.test(request.headers.get("user-agent") || "")) return no();
  if (troppe(request.headers.get("cf-connecting-ip") || "anon")) return no();
  const d = (await request.json().catch(() => null)) || {};
  try {
    await env.BESA_KV.put(`v:${giorno()}:${d.nuovo === true ? "n" : "r"}:${crypto.randomUUID()}`, "", { expirationTtl: TTL });
  } catch { return no(); }
  return json({ ok: true }, 201);
}

async function contaGiorno(env, g) {
  let n = 0, r = 0, cursor;
  do {
    const p = await env.BESA_KV.list({ prefix: `v:${g}:`, cursor });
    for (const k of p.keys) k.name[13] === "n" ? n++ : r++;
    cursor = p.list_complete ? undefined : p.cursor;
  } while (cursor);
  return [n + r, n]; // [visitatori del giorno, di cui per la prima volta]
}

// Solo la proprietaria legge i numeri.
export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  const oggi = giorno(), ieri = piu(oggi, -1);
  const s = JSON.parse((await env.BESA_KV.get(KEY)) || "null") || { fino: null, giorni: {} };
  let g = s.fino && piu(s.fino, 1);
  if (!g) {
    const primo = (await env.BESA_KV.list({ prefix: "v:", limit: 1 })).keys[0];
    g = primo ? primo.name.slice(2, 12) : oggi;
  }
  const giorni = { ...s.giorni };
  let cambiato = false;
  for (; g <= oggi; g = piu(g, 1)) {
    const c = await contaGiorno(env, g);
    if (c[0]) giorni[g] = c;
    // Ieri resta aperto: il KV può impiegare un po' a mostrare le ultime visite.
    if (g < ieri) { s.fino = g; if (c[0]) s.giorni[g] = c; cambiato = true; }
  }
  if (cambiato) await env.BESA_KV.put(KEY, JSON.stringify(s)).catch(() => {});
  const somma = (da, i) => Object.entries(giorni).reduce((t, [k, c]) => t + (k >= da ? c[i] : 0), 0);
  const ultimi = Array.from({ length: 14 }, (_, i) => { const k = piu(oggi, -i); return { giorno: k, visite: (giorni[k] || [0])[0] }; });
  return json({
    persone: somma("", 1),
    oggi: (giorni[oggi] || [0])[0],
    settimana: somma(piu(oggi, -6), 0),
    mese: somma(piu(oggi, -29), 0),
    dal: Object.keys(giorni).sort()[0] || null,
    ultimi,
  });
}
