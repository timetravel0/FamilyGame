# Effetti OpenFX: prove e misure

Ordine di lavoro: `docs/opus-prompt-openfx-effects.md`. Provenienza di ogni foglio: `docs/references.md`.

## M0: com'era (v1.15.0), giocando la build

**Fondali.** `docs/opus-prompt-backgrounds.md` risulta **già eseguito**, dalla v1.7.1 alla v1.12.0 (`BACKGROUNDS.md`).
Gli effetti stanno sopra quei fondali, che qui non cambiano di un byte.

**Eroi.** Papà e Mamma hanno il nome generico; gli altri due nel gioco si chiamano **LOLLO** e **TIFFY**
(`config.json`), non Bimbo e Teen come dice l'ordine di lavoro. C'erano già: non toccati, vedi i residui.

| Momento | Prima |
|---|---|
| Stella presa | scritta `+1`, `COMBO`, suono |
| Salto, atterraggio, corsa | solo il suono del salto |
| Nemico sconfitto | `KO!` e 14 quadratini colorati |
| Colpito, caduto | scritta, eroe che lampeggia, un cuore si spegne di colpo |
| Punto di ripartenza | un suono; tra un'area e l'altra `AVANTI!` |
| Livello finito | `NUOVO LIVELLO!`; alla fine il riepilogo, fermo |
| Abilità | Papà: due cerchi sottili. Mamma, Teen: una scritta. Bimbo: niente |
| Barra e pulsanti | nessuna reazione |

![Verticale](fx-m0-verticale.webp)
![Orizzontale](fx-m0-orizzontale.webp)

| Misura di partenza | v1.15.0 |
|---|---|
| Si gioca a freddo, 10 Mbit/s e 40 ms, mediana di 5 | 3146 ms |
| Prima immagine | 160 ms |
| Scaricato fino al titolo | 2,97 MB (la prova ne ammette 3,5) |
| Copia senza rete | 39 file, 3,16 MB |
| Lavoro per fotogramma, verticale: corsa / tutto insieme | 8,5 / 8,1 ms |
| Lavoro per fotogramma, orizzontale: corsa / tutto insieme | 16,7 / 17,0 ms |

Il lavoro per fotogramma (`tests/frames.mjs`) è misurato senza scheda grafica: vale solo per confrontare due versioni.

## M1: prova di stile, tre effetti prima degli altri

Stella presa, polvere d'atterraggio, SPINTA di Papà. Stessi istanti, nel gioco, a misura vera.

![Tre strade](fx-m1-prova.webp)

| Riga | Strada | Giudizio |
|---|---|---|
| 1 | OpenFX così com'è: colori originali, 64 px ingranditi, pixel netti | **stona.** La polvere sembra un'esplosione, i quadrettoni sono quattro volte la grana dei personaggi |
| 2 | Colori del gioco, stessi 64 px | i colori vanno, la grana no: si vede soprattutto nella SPINTA |
| 3 | Colori del gioco, 256 px, circa un pixel per pixel, disegno morbido | **scelta.** La grana è quella dei personaggi (1,08 pixel di canvas) |

I fondali sono dipinti, ma i personaggi e le stelle sono già pixel art: per questo OpenFX può starci, se la grana coincide.
La SPINTA è ingrandita circa due volte per coprire il suo raggio: essendo luce, regge.

Scartati lungo la strada: **Ground Pound** come polvere (sembrava un anello magico; ora fa la SPINTA) e i primi
fotogrammi di **Starfall** per la stella (si vedeva una meteora).
**Pannelli e schermate di OpenFX: no.** Hanno cornici d'ottone e un carattere loro, il gioco ha pannelli piatti e Baloo 2.

## M2–M5: gli effetti

Un solo lettore (`project/fx.js`) legge il JSON di OpenFX: riquadri, perno, durate, ciclo. Sedici controlli su tempo, perno,
specchio, fogli e provenienza, più uno per ogni evento (`tests/fx.mjs`, dentro `npm test`).

| Momento | Effetto |
|---|---|
| Stella presa | scintille d'oro dove stava; la stella della barra balza e brilla |
| Salto e atterraggio | due sbuffi ai piedi, piccoli partendo, grandi arrivando |
| Corsa | scia crema, una volta per scatto |
| Colpito | scintilla rosa; il cuore perso si spezza nella barra |
| Nemico sconfitto | nuvoletta lilla, con i quadratini e il `KO!` di prima |
| Punto di ripartenza | una lanterna si accende all'inizio di ogni area, e dopo una caduta |
| Livello finito, vittoria | coriandoli ai lati, uno per volta; i cuori che tornano brillano |
| Papà / Mamma / Bimbo / Teen | anello azzurro / fiore rosa / ali verdi / scia dorata |
| Pulsanti dei menu | scendono sotto il dito e brillano |

**Saltati apposta:** pannelli, bordi e schermate di OpenFX (vedi M1); «Combo Flame» e «Crit Starburst», che hanno scritte
incorporate; ogni preset con armi. I cerchi sottili della SPINTA sono stati sostituiti, non affiancati.
La lanterna **non** segue il suono di checkpoint, che scatta ogni 360 unità: sarebbe stata sempre accesa.

## M6: peso, senza rete, fluidità

| | v1.15.0 | v1.16.0 |
|---|---|---|
| Peso aggiunto | — | **183 KB**: foglio 165, JSON 9,5, codice il resto (limite che mi ero dato: 250) |
| Copia senza rete | 39 file, 3,16 MB | 42 file, 3,35 MB, effetti compresi |
| Si gioca a freddo, mediana di 5 | 3135 ms | 3187 ms (+52; limite che mi ero dato: +200) |
| Al ritorno | 958 ms | 969 ms |
| Lavoro per fotogramma, verticale: corsa / tutto insieme | 8,0–8,5 / 8,8–8,9 ms | 8,2–8,3 / 9,0–9,1 ms |
| Lavoro per fotogramma, orizzontale: corsa / tutto insieme | 15,1–15,3 / 16,1–17,4 ms | 14,5–18,0 / 14,3–15,7 ms |

Due giri ciascuna, sullo stesso computer. In orizzontale la misura oscilla più della differenza: **nessun peggioramento
misurabile**, non un miglioramento.

Fondali, personaggi, logo, `config.json` e `terrain.json` sono identici byte per byte alla v1.15.0.
Nessun lampo a tutto schermo. Con «Riduci movimento» gli effetti calano (provato).

## M7: gate giocato su `dist/`, v1.16.0

- **Stesso gioco, dimostrato.** 60 partite con comandi casuali, tutti gli eroi e le abilità, 85.979 passi: posizione, velocità,
  vite, stelle, punti, tempo e nemici **identici passo per passo** alla v1.15.0 (`tests/same.mjs`).
- **Giocato** col tocco dal titolo alla vittoria: 16 partite, 8 in verticale e 8 in orizzontale, tutti e cinque gli eroi, più
  chi va contro i nemici, chi ci salta in testa e chi corre. 16 vittorie, nessun errore, **12 effetti su 12 visti**.
  Giocava uno script con tocchi veri, non una persona; l'abilità la premeva un timer.
- `npm run test:all` verde: 129 controlli, 247 combinazioni di testi senza sovrapposizioni, partita intera senza rete, aggiornamento.
  Difficoltà come prima: bambino 100%, distratto 90%, a caso 90%, corre 100%, mai salto 0%.
- `wrangler deploy --dry-run` pulito.

Stessi istanti, prima a sinistra e dopo a destra:

![Verticale](fx-m7-verticale.webp)
![Orizzontale](fx-m7-orizzontale.webp)

### Residui

1. **iPhone vero.** Tocco, resa in Safari e fluidità non si provano con Chromium. In questo giro non è stato usato nemmeno WebKit.
2. **Nomi degli eroi.** Nel gioco si legge LOLLO e TIFFY, l'ordine di lavoro vuole Bimbo e Teen. C'erano già dalla prima
   versione: non cambiati, decide Daniele. Sono due etichette in `config.json`, più editor e README.
3. **Lanterna vicino a una stella** nell'area 1-2: per un secondo e mezzo stanno accanto. Un bambino prova a prenderla?
4. **SPINTA** ingrandita circa due volte: da vicino è un po' più morbida del resto.
5. **Vittoria in verticale:** il riepilogo occupa quasi tutto, i coriandoli si vedono solo ai bordi.
6. **Cartello dei nemici allo specchio** («BANDITI»): è nell'arte originale, già segnalato in `BACKGROUNDS.md`.
7. **Suoni:** nessuno nuovo.

### Due minuti su iPhone

Prima di tutto il badge nel titolo: **v1.16.0**. Se dice 1.15.0, chiudi e riapri, o tocca AGGIORNA.

1. **Titolo (10 s):** tieni premuto il pulsante verde: scende? Al rilascio, scintille sotto il dito.
2. **Papà, area 1 (25 s), in verticale:** cammina, salta, corri. Sbuffi ai piedi, scia, scintille sulla stella e sulla barra. Scatta?
3. **SPINTA** vicino a un nemico: l'anello azzurro arriva fino a lui? Poi saltagli in testa: nuvoletta.
4. **Fatti colpire una volta:** il cuore si spezza nella barra. È gentile o spaventa?
5. **Area 2 (15 s):** la lanterna si accende accanto all'eroe.
6. **Gira il telefono (40 s):** Mamma, doppio salto: fiore. Lollo, salto tenuto: ali. Tiffy, SCATTO: scia dorata.
7. **Fine del livello 1:** coriandoli ai lati, la scritta resta leggibile.
8. **Modalità aereo,** riapri dall'icona: gli effetti ci sono ancora.
