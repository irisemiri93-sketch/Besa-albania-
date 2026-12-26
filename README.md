# Besa – guida all'Albania

Sito statico (cartella `public/`) + API (cartella `functions/`). Funziona sia come Cloudflare **Worker** (`wrangler.jsonc` + `src/worker.js`, lo spazio KV si crea da solo) sia come progetto **Pages**:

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

## Commenti dei visitatori

In fondo alla pagina c'è il modulo "La tua opinione" (sezione `#commenti`). I commenti si salvano nello stesso KV `BESA_KV` (chiave `commenti`, ultimi 500) e non sono pubblici: li vedi solo tu, in fondo alla pagina, dopo aver fatto l'accesso con `#admin`. Ogni visitatore può inviarne al massimo 5 all'ora.

- `functions/api/commenti.js` – invio (pubblico) e lettura (solo admin).
- `functions/api/commenti/[id].js` – eliminazione (solo admin).

## Quante persone visitano Besa

Apri `https://<tuo-sito>/#visite` (la prima volta chiede la password admin): vedi le persone in totale, le visite di oggi, degli ultimi 7 e 30 giorni e i 14 giorni più recenti.

- `functions/api/visite.js` – conteggio (pubblico, chiamato da `besa-cf.js` una volta al giorno per browser) e lettura (solo admin).
- Ogni visita è una chiave `v:<giorno>:…` nel KV `BESA_KV`, senza IP né dati personali; i giorni conclusi vengono sommati nella chiave `visite` quando apri la pagina. Le chiavi singole scadono dopo 400 giorni: apri la pagina almeno una volta all'anno.
- Ogni visita usa una scrittura del KV. Il piano gratuito di Cloudflare ne ha 1.000 al giorno, condivise con chat e commenti: se Besa si avvicina a quel numero di visitatori al giorno serve il piano a pagamento.
