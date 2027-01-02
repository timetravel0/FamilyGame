# Famiglia in Avventura

Un platform a pixel per bambini, in italiano, che gira nel browser di telefono e computer.
Papà, Mamma, Bimbo e Teen corrono, saltano e raccolgono stelle in due livelli dipinti.
Niente account, niente pubblicità, nessun dato raccolto.

**[Gioca: family.hiddenbytes.dev](https://family.hiddenbytes.dev)** ·
**v1.17.1** · parte di [HiddenBytes Worlds](https://worlds.hiddenbytes.dev):
all'avvio la splash HiddenBytes con il link allo store. Il gioco è in
italiano; non esiste una versione inglese.

## Come si gioca

Il telefono si tiene come si vuole: in orizzontale il gioco è a tutto schermo e si vede più mondo.

| | Telefono | Computer |
|---|---|---|
| Camminare | pollice sullo stick, trascina di poco | frecce, oppure `A` `D` |
| Correre | trascina fino all'anello | `Maiusc` |
| Saltare | SALTA, o un punto qualsiasi di quella metà | `Spazio` |
| Abilità dell'eroe | pulsante tondo col suo colore | `F` |
| Cambiare eroe (con Famiglia) | Cambia | `Q` `E` |
| Pausa | pulsante in alto | `Esc` |

In pausa si scelgono comandi per mancini e comandi grandi.

Arriva in fondo a ogni area, salta la buca e salta in testa ai nemici. Se finisci le vite
riparti dall'area dove eri arrivato, con le stelle già prese.

## Sulla schermata Home, anche senza rete

**Metterlo sull'iPhone** (una volta sola, con la rete):

1. Apri il gioco in Safari.
2. Tocca *Condividi*, poi *Aggiungi alla schermata Home*. Se non si vede subito, scorri l'elenco.
3. **Apri il gioco dalla nuova icona, ancora con la rete**, e aspetta una decina di secondi nel titolo: l'icona ha una
   memoria sua, diversa da quella di Safari, e la copia per giocare senza rete arriva lì. Sono circa 3 MB.

Su Android il gioco lo propone da solo nel titolo, oppure dal menu del browser: *Installa app*.

**Senza rete** si gioca tutto, dall'inizio alla fine: aereo, macchina, montagna. Con una rete lentissima il gioco aspetta
quattro secondi e poi parte con la copia.

**Gli aggiornamenti** arrivano da soli. Una partita non viene mai interrotta: se esce una versione nuova mentre il gioco
è aperto, nel menu compare *Nuova versione pronta*. Si può toccare **Aggiorna** o ignorarlo: alla prossima
apertura sarà già quella nuova.

**Ciò che è salvato resta**: comandi per mancini, comandi grandi e disegni dell'editor sopravvivono agli aggiornamenti.
Togliendo l'icona, il telefono cancella anche loro. I disegni fatti in Safari non passano all'icona: dall'editor si usano
*Esporta file* e *Importa file*.

## Provarlo sul proprio computer

Serve [Node.js](https://nodejs.org) 22 o successivo.

```bash
npm install
npm run dev        # gioco su http://localhost:3000, editor su /terrain-editor
```

`npm run dev` serve i file statici di `project/`, senza database. Per salvare le modifiche
dell'editor in SQLite c'è il server facoltativo: vedi `project/SERVER-README.md`.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm test` | costruisce `dist/`, la apre in Chrome, arriva a giocare, fallisce a ogni errore in console |
| `npm run test:all` | in più: 13 formati nei due versi, comandi con più dita, difficoltà misurata con 500 partite, partita intera a server spento, aggiornamenti |
| `node tests/load.mjs dist` | quanto si aspetta alla prima visita e al ritorno |
| `npm run fx` | ricompone il foglio degli effetti da `art/fx/` |
| `node tests/played.mjs` | gioca i due livelli nei due versi, con tutti gli eroi, ed elenca gli effetti visti |
| `node tests/same.mjs A B` | due build giocano allo stesso modo, passo per passo? |
| `node tests/frames.mjs A B` | quanto costa un fotogramma |
| `npm run build` | prepara `dist/`, esattamente ciò che va online |
| `npm run preview` | prova `dist/` nel runtime di Cloudflare, sul proprio computer |
| `npm run art` | rigenera gli asset leggeri da `art/` (fondali: vedi `tools/scenes/README.md`) |
| `node tests/screens.mjs dist foto` | dopo la build, fotografa le 7 aree |

## Pubblicare su Cloudflare

La configurazione è in `wrangler.jsonc`: un Worker di soli file statici chiamato `familygame`.

```bash
npm install
npx wrangler login     # una volta sola, apre il browser
npm run deploy         # test, build e pubblicazione
```

Il dominio personalizzato è `family.hiddenbytes.dev` (route in
`wrangler.jsonc`). In alternativa, collegando questo repository da Cloudflare: comando di build `npm run build`, comando di deploy `npx wrangler deploy`.

## Cambiare versione

Il numero sta in tre punti: `project/version.js` (il badge nel gioco), `package.json` e
`project/package.json`. Se non coincidono la build si ferma.

## Se l'app installata si comporta male

La copia sui telefoni si può spegnere da qui, senza toccarli:

1. In `project/version.js` metti `OFFLINE = false`, alza la versione, pubblica.
2. Ogni telefono, alla prima apertura con la rete, butta la copia e torna a un sito normale. I salvataggi restano.
3. Risolto il problema: `OFFLINE = true`, versione nuova, pubblica.

La build scrive `COPIA SENZA RETE SPENTA` finché è spenta. Non cancellare `sw.js` dal sito al posto di questo: i telefoni
che hanno già la copia la terrebbero.

## Stato (2 gennaio 2027)

Live **v1.17.1** su family.hiddenbytes.dev, con splash HiddenBytes. Residuali
onesti: `docs/playtest/REPORT.md` arriva alla v1.7 ed è storico, non descrive
la v1.17.1; qualità di stelle e sprite dei nemici da riverificare sul build
live e giudizio su iPhone ancora da registrare per questa versione.

## Dove sono le cose

- `project/` il gioco e l'editor · `art/` i disegni originali e i fondali derivati, mai pubblicati così come sono
- `project/assets/config.json` velocità, vite, stelle, nemici · `terrain.json` il terreno
- `docs/playtest/` prove, misure e residui: `REPORT.md` fino alla v1.7, `BACKGROUNDS.md` per i fondali, `EFFECTS.md` per gli effetti
- `docs/references.md` da dove viene ciò che non è nostro
- `SOLUTION.md` come funziona dentro

I font Press Start 2P e Baloo 2 sono inclusi con licenza OFL.

Gli effetti sono generati con [OpenFX](https://github.com/selimagirel/OpenFX) di Selim.py, licenza MIT: vedi `docs/references.md`.
