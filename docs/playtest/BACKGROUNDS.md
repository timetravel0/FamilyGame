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
