export const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const isAdmin = (request, env) =>
  !!env.ADMIN_PASSWORD && request.headers.get("authorization") === "Bearer " + env.ADMIN_PASSWORD;
export const load = async env => JSON.parse((await env.BESA_KV.get("case")) || "[]");
export const save = (env, rows) => env.BESA_KV.put("case", JSON.stringify(rows));
const FIELDS = { titolo: 80, zona: 60, tipo: 30, descrizione: 600, host: 60, contatto: 80, aggiornato: 40 };
export function clean(d) {
  const o = {};
  for (const [k, max] of Object.entries(FIELDS)) o[k] = String((d && d[k]) || "").slice(0, max);
  o.ospiti = Math.max(1, Math.min(30, Number(d.ospiti) || 1));
  o.prezzo = Math.max(0, Number(d.prezzo) || 0);
  o.italiano = !!d.italiano;
  return o;
}
