import { json } from "./_shared.js";
export async function onRequestPost({ request, env }) {
  const { password } = await request.json().catch(() => ({}));
  const ok = !!env.ADMIN_PASSWORD && password === env.ADMIN_PASSWORD;
  return json({ ok }, ok ? 200 : 403);
}
