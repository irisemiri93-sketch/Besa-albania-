// Punto d'ingresso per Cloudflare Workers: instrada /api/* alle stesse funzioni usate da Pages.
import * as chat from "../functions/api/chat.js";
import * as login from "../functions/api/login.js";
import * as caseList from "../functions/api/case.js";
import * as caseItem from "../functions/api/case/[id].js";
import * as commenti from "../functions/api/commenti.js";
import * as visite from "../functions/api/visite.js";
import * as commento from "../functions/api/commenti/[id].js";

const ROUTES = [
  [/^\/api\/chat$/, chat],
  [/^\/api\/login$/, login],
  [/^\/api\/case$/, caseList],
  [/^\/api\/case\/([^/]+)$/, caseItem],
  [/^\/api\/visite$/, visite],
  [/^\/api\/commenti$/, commenti],
  [/^\/api\/commenti\/([^/]+)$/, commento],
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    for (const [re, mod] of ROUTES) {
      const m = re.exec(url.pathname);
      if (!m) continue;
      const method = request.method.charAt(0) + request.method.slice(1).toLowerCase();
      const fn = mod["onRequest" + method] || mod.onRequest;
      if (!fn) return new Response("Method not allowed", { status: 405 });
      return fn({ request, env, params: { id: m[1] && decodeURIComponent(m[1]) }, waitUntil: ctx.waitUntil.bind(ctx) });
    }
    if (url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
