import { json, isAdmin, load, save, clean } from "../_shared.js";

export async function onRequestPut({ request, env, params }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  const rows = await load(env);
  const i = rows.findIndex(r => r.id === params.id);
  if (i < 0) return json({ error: "not found" }, 404);
  rows[i] = { id: params.id, ...clean(await request.json()) };
  await save(env, rows);
  return json(rows[i]);
}

export async function onRequestDelete({ request, env, params }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  await save(env, (await load(env)).filter(r => r.id !== params.id));
  return json({ ok: true });
}
