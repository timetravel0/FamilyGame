# Opus work order — rifare i fondali (qualità vera, non blocchi)

Daniele ha pubblicato v1.7.0 su Cloudflare, ci ha giocato su iPhone e ha detto: «i fondali non vanno bene», poi «grossi problemi con la qualità dei fondali». Ha ragione e la causa è misurata (24 Dec 2026):

- Gli originali `art/level.png` e `art/level2.png` sono 1536×1024 e contengono 3–4 panorami impilati. Ogni area è una striscia alta **341 px** (livello 1) o **234–288 px** (livello 2).
- In gioco la striscia è stirata su una banda alta **1050 px** (`BAND_HEIGHT` in `project/level-data.js`, `bandHeight` in config): upscale **3,1×** al livello 1, fino a **4,5×** al livello 2.
- Il canvas ha `imageSmoothingEnabled = false` (`project/main.js`): ogni pixel sorgente diventa un blocchetto 3×3/4×4. Grana grossa ovunque.
- Lo zoom mostra solo ~23% della larghezza dell'area in portrait: albero gigante, poco mondo davanti.
- Il terreno calpestabile disegnato dal codice non coincide col suolo dipinto (area 2: piattaforma muschiosa che galleggia sopra gli alberi dipinti, personaggio che salta nel vuoto).

Endpoint: giocando su iPhone (390×844, portrait) i fondali si vedono **nitidi e pittorici, mai a blocchi**, si vede abbastanza mondo davanti per giocare, i piedi stanno sul suolo dipinto in ogni area, e il peso resta da sito statico gratuito. Nessun nuovo livello, nessuna nuova meccanica: è un pass di qualità visiva sui fondali e sulla loro resa.

## Regole dure

- **Gioca prima e dopo**, a 390×844 e desktop, screenshot di ogni area (7) prima/dopo allo stesso punto. I numeri non sostituiscono l'occhio: se uno screenshot dopo non è chiaramente più bello di prima, non è finito.
- **Gli originali in `art/` non si toccano** e restano recuperabili. Ogni arte nuova o derivata è dichiarata come tale in `art/README.md` (cosa è originale, cosa è upscale, cosa è generato, con che strumento).
- **Niente dettaglio inventato spacciato per originale.** Se usi upscale AI o generazione, dillo nei commit e in `art/README.md`; la coerenza con personaggi e stile esistenti è il criterio, non la nitidezza da sola.
- **Peso**: primo fotogramma giocabile < 2 MB, sito intero < 5 MB, nessun file > 500 KB senza motivo scritto (budget M4 del pass precedente, non si regredisce).
- **Statico e gratuito**: Cloudflare Workers statico, build `npm run build`, deploy `npx wrangler deploy`. Tu prepari e mergi su master con messaggi puliti (mai `[skip ci]`: Workers Builds lo onora e salta il deploy); la pubblicazione resta di Daniele.
- **Italiano, caldo, per bambini**: la difficoltà finibile da un bambino (M3 precedente) non si tocca; se cambi scala/zoom, riverifica con le corse naive scriptate.
- Badge versione a ogni milestone; report italiano per milestone con screenshot prima/dopo.

## Milestone

### M0 — Baseline misurata giocando
Screenshot delle 7 aree a 390×844 allo stato v1.7.0, upscale effettivo per area (banda/sorgente), percentuale di mondo visibile, elenco dei punti dove piedi/piattaforme non coincidono col suolo dipinto. Questi screenshot sono il confronto obbligatorio di M5.

### M1 — Resa immediata: smoothing selettivo e zoom onesto
- `imageSmoothingEnabled = true` **solo** per il disegno dei fondali (sprite e UI restano pixel-perfect come ora), qualità alta.
- Riduci lo zoom: banda e scala tali che in portrait si veda almeno ~40% della larghezza dell'area e il personaggio resti leggibile e grande per un bambino. Riscala coerentemente fisica, salti, nemici, stelle: la giocabilità M3 si riverifica, non si assume.
- Confronto screenshot M0/M1 stessa inquadratura: se il fondale è solo «morbido ma vuoto», dillo — M2/M3 decidono il resto.

### M2 — Fondali ad alta risoluzione vera
Scegli e dichiara una delle due strade, con prova su **una** area prima di farle tutte:
- **A. Upscale AI 3–4×** delle 7 strisce dagli originali, poi WebP nel budget. Criterio: niente artefatti, niente volti/testi deformati (il cartello «A casa è dove siamo insieme» deve restare leggibile e corretto), stile pittorico coerente.
- **B. Fondali nuovi generati** larghi e ad alta risoluzione (almeno 2× la banda a schermo), stesso mondo e palette (paese al tramonto, casa di famiglia), suolo dipinto allineato al terreno di gioco fin dal disegno. Ogni area approvabile da screenshot; nessuna area peggiore dell'originale.
In entrambi i casi: sorgenti nuove in `art/` con provenienza dichiarata, pipeline `npm run art` riproducibile, budget peso rispettato. Se nessuna strada supera l'originale in screenshot, fermati a M1 e dichiara il residuale invece di spedire peggio.

### M3 — Suolo dipinto = suolo calpestabile
In ogni area: profilo terreno, span solidi e piattaforme coincidono col disegno (niente piattaforme galleggianti sopra alberi dipinti, niente piedi nel vuoto o sepolti). Dove il disegno ha ponti, muretti, gradini, il personaggio ci cammina sopra davvero. Editor coerente: ciò che l'editor mostra è ciò che si gioca. Verifica con screenshot a ogni piattaforma e ai bordi delle buche.

### M4 — Transizioni e parallasse leggera
Passaggio tra aree senza salto visivo (dissolvenza o continuità del suolo), e se il budget lo consente un livello di parallasse cielo/colline dietro il fondale per dare profondità senza appesantire. Solo se M2 lo rende possibile senza artefatti; altrimenti dichiara perché no.

### M5 — Gate finale giocato
Partita intera entrambi i livelli a 390×844 e desktop, screenshot 7 aree prima/dopo affiancati, numeri contro M0 (upscale effettivo, mondo visibile, peso, fps), corse naive M3 riverificate, test suite verde, build e `wrangler deploy --dry-run` puliti, badge nuovo. Residuali dichiarati e checklist iPhone di due minuti per Daniele: cosa guardare in ogni area per dire «ora va bene».

## Fuori scope
Nuovi livelli/personaggi/meccaniche, multiplayer, audio nuovo, pubblicazione Cloudflare (resta di Daniele), modifiche alla difficoltà oltre a riverificarla dopo il cambio scala.
