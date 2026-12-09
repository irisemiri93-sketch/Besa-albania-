# Besa – guida all'Albania

Sito statico (cartella `public/`) + Cloudflare Pages Functions (cartella `functions/`):

- `functions/api/chat.js` – chat con Besa tramite l'API di Claude (chiave segreta `ANTHROPIC_API_KEY`, limite 60 domande/ora per visitatore).
- `functions/api/case.js`, `functions/api/case/[id].js` – elenco delle case, salvato nel KV `BESA_KV`. Solo chi conosce `ADMIN_PASSWORD` può aggiungere, modificare o eliminare.
- `public/besa-cf.js` – collega la pagina a queste API.

## Variabili su Cloudflare (Settings → Variables and Secrets)

| Nome | Tipo | Valore |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Secret | la chiave da console.anthropic.com |
| `ADMIN_PASSWORD` | Secret | una password solo tua |
| `MODEL` | Text (facoltativa) | `claude-haiku-5-5` (default) |

Binding KV (Settings → Bindings → KV namespace): nome variabile `BESA_KV`.

## Aggiungere case

Apri `https://<tuo-sito>/#admin`, inserisci la password: compare il modulo "Aggiungi una casa". Per uscire: `/#logout`.
