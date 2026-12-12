import { json, isAdmin } from "../_shared.js";
import { loadC, saveC } from "../commenti.js";

export async function onRequestDelete({ request, env, params }) {
  if (!isAdmin(request, env)) return json({ error: "forbidden" }, 403);
  await saveC(env, (await loadC(env)).filter(r => r.id !== params.id));
  return json({ ok: true });
}
