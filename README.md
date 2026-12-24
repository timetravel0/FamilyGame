# Famiglia in Avventura

Un platform a pixel per bambini, in italiano, che gira nel browser di telefono e computer.
Papà, Mamma, Lollo e Tiffy corrono, saltano e raccolgono stelle in due livelli dipinti.
Niente account, niente pubblicità, nessun dato raccolto.

## Come si gioca

| | Telefono | Computer |
|---|---|---|
| Correre | ◀ ▶ | frecce, oppure `A` `D` |
| Saltare | SALTA | `Spazio` |
| Andare più veloci | Corri | `Maiusc` |
| Abilità dell'eroe | Abilità | `F` |
| Cambiare eroe (con Famiglia) | Cambia | `Q` `E` |
| Pausa | pulsante in alto | `Esc` |

Arriva in fondo a ogni area, salta la buca e salta in testa ai nemici. Se finisci le vite
riparti dall'area dove eri arrivato, con le stelle già prese.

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
| `npm run test:all` | in più: testi sovrapposti su 9 formati, difficoltà misurata con 500 partite |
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

Alla fine wrangler stampa l'indirizzo pubblico. In alternativa, collegando questo repository
da Cloudflare: comando di build `npm run build`, comando di deploy `npx wrangler deploy`.

## Cambiare versione

Il numero sta in tre punti: `project/version.js` (il badge nel gioco), `package.json` e
`project/package.json`. Se non coincidono la build si ferma.

## Dove sono le cose

- `project/` il gioco e l'editor · `art/` i disegni originali e i fondali derivati, mai pubblicati così come sono
- `project/assets/config.json` velocità, vite, stelle, nemici · `terrain.json` il terreno
- `docs/playtest/` prove, misure e residui: `REPORT.md` fino alla v1.7, `BACKGROUNDS.md` per i fondali
- `SOLUTION.md` come funziona dentro

I font Press Start 2P e Baloo 2 sono inclusi con licenza OFL.
