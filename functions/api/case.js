import { json, isAdmin, load, save, clean } from "./_shared.js";

export async function onRequestGet({ env }) {
  const rows = await load(env);
  rows.sort((a, b) => String(b.aggiornato).localeCompare(String(a.aggiornato)));
  return json(rows);
}

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  const rows = await load(env);
  const row = { id: crypto.randomUUID(), ...clean(await request.json()) };
  rows.push(row);
  await save(env, rows);
  return json(row, 201);
}
