# Fondali: diario di prova

Un capitolo per milestone di `docs/opus-prompt-backgrounds.md`. Telefono = Chromium 390×844 col tocco,
computer = 1280×800 con la tastiera. Le foto si rifanno con `node tests/screens.mjs`, sempre negli
stessi punti del disegno. Ciò che solo un iPhone vero può dimostrare è tra i residui.

## M0: baseline giocata (v1.7.0; il badge passa a v1.7.1)

| Area | Riga originale | Ingrandimento sul canvas | Mondo visibile in larghezza |
|---|---|---|---|
| 1-1, 1-2 | 1536×341 | 3,08× | 22,8% |
| 1-3 | 1536×342 | 3,07× | 22,9% |
| 2-1 | 1536×288 | 3,65× | 19,3% |
| 2-2 | 1536×236 | 4,45× | 15,8% |
| 2-3 | 1536×234 | 4,49× | 15,7% |
| 2-4 | 1536×255 | 4,12× | 17,1% |

Senza smoothing: ogni pixel dipinto diventa un blocco di 3 o 4 pixel di canvas.
Peso: 1,49 MB fino al livello 1, 2,08 MB il sito. 60 fps su Chromium. Partita intera col tocco: vinta, 44 s.

**Dove i piedi non stanno sul disegno** (12 foto per area, una ogni 128 pixel):

| Area | Punto (x nel disegno) | Cosa si vede |
|---|---|---|
| 1-1 | 780–1240 | si cammina davanti al muretto e dentro l'arco del ponte, sopra l'acqua |
| 1-2 | 592–1015 | la piattaforma muschiosa è una lastra sottile appesa sopra gli alberi |
| 1-2 | 1120–1288 | i piedi stanno 10 px sotto il bordo del muretto |
| 1-2 | 1288–1536 | si cammina davanti al muro e ai gradini, che sembrano calpestabili |
| 2-3 | 965–1536 | si cammina dentro un muro alto 66 px, coi piedi a metà delle pietre |
| 2-1, 2-2, 2-3 | ovunque | sotto i piedi restano solo 14–23 px di suolo dipinto |

Ogni area ha una scala diversa: il lampione del livello 2 è più grande di quello del livello 1.

![Le 7 aree, due punti ciascuna](bg-m0.webp)

## M1: resa immediata (v1.8.0)

- Lo smoothing vale solo per i fondali. Personaggi, stelle e testi restano a pixel netti.
- Una sola scala per tutte le aree: 1,75 pixel di canvas per pixel del disegno (prima da 3,07 a 4,49).
  **Mondo visibile: 40,2% ovunque** (prima 15,7–22,9%).
- La fisica non è stata riscritta: il mondo tiene le sue unità e cambia solo l'inquadratura, quindi salti,
  velocità e buca del livello 1 sono identici. Le aree del livello 2, che erano più larghe, ora misurano
  quanto quelle del livello 1; stelle e nemici sono stati riportati negli stessi punti del disegno.
- Personaggi, nemici e raggio di raccolta ingranditi del 25% nel mondo: papà è alto 61 px su iPhone (prima 85),
  disegnato quasi 1:1 rispetto al suo sprite.
- Le modifiche salvate con l'editor vengono convertite alla scala nuova.

| Bot, 100 partite | M0 | M1 |
|---|---|---|
| bambino / distratto / cieco / corre | 100 / 88 / 99 / 100% | 100 / 88 / 99 / 100% |
| mai salto | 0% | 0% |

Partite vere vinte: tocco (papà, Famiglia), tastiera (Famiglia).

**Giudizio a occhio:** si vede finalmente dove si va e la grana è sparita, ma è «morbido ma vuoto»:
sopra la riga dipinta c'è solo una sfumatura, gli alberi finiscono con un taglio dritto, sotto il suolo c'è
una fascia scura. Non basta: servono M2 e M3.

![Prima e dopo, stessi punti](bg-m1.webp)

## M2: fondali ad alta risoluzione (v1.9.0)

**Strada scelta: A, ingrandimento AI degli originali** (Real-ESRGAN), con in più ciò che l'inquadratura larga
richiede e le righe dipinte non avevano: cime degli alberi, cielo, suolo. Tutto ricavato dai pixel originali;
niente è generato da un testo. Provenienza pezzo per pezzo in `art/README.md`, comandi in `tools/scenes/README.md`.

**Prova sull'area 1-1, prima di fare le altre.** Dati al modello così come sono, gli originali restano a
quadretti: scambia la griglia dei pixel per un dettaglio. Sciogliendola prima con una sfocatura di 1 px il
risultato è pittorico. Nei cartelli un secondo modello tiene le lettere più pulite: «A CASA È DOVE SIAMO INSIEME»,
«AVVENTURA FAMIGLIA RICORDI SOGNI», «OGNI GIORNO UNA NUOVA AVVENTURA!», «BENVENUTI NEL NOSTRO QUARTIERE!»
sono leggibili e corretti.

![Prova: prima e dopo, dettaglio](bg-m2-prova.webp)

| | M0 | M2 |
|---|---|---|
| Ingrandimento sul canvas | 3,07–4,49× | **1,0×** (scene 2688×1036, un pixel per pixel di canvas) |
| Titolo + livello 1 | 1,49 MB | 1,86 MB (limite 2) |
| Sito intero | 2,08 MB | 3,04 MB (limite 5) |
| Fondale più pesante | 154 KB circa | 286 KB (limite 500) |

- Il cielo è un'immagine a parte, dietro la scena: serve anche alla parallasse di M4.
- Nell'area 2-2 c'erano tre quadratini di colore fuori posto già nel disegno: coperti con la collina accanto.
- Le modifiche ai fondali fatte con l'editor continuano a funzionare: si ridisegna a 1536 px di larghezza,
  altrimenti non entrerebbero nella memoria del browser.

![Prima e dopo, stessi punti](bg-m2.webp)
