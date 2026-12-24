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
| Fondale più pesante | 166 KB | 286 KB (limite 500) |

- Il cielo è un'immagine a parte, dietro la scena: serve anche alla parallasse di M4.
- Nell'area 2-2 c'erano tre quadratini di colore fuori posto già nel disegno: coperti con la collina accanto.
- Le modifiche ai fondali fatte con l'editor continuano a funzionare: si ridisegna a 1536 px di larghezza,
  altrimenti non entrerebbero nella memoria del browser.

![Prima e dopo, stessi punti](bg-m2.webp)

## M3: suolo dipinto = suolo calpestabile (v1.10.0)

- **1-1:** si sale sul muretto e si attraversa il ponte, seguendo l'arco. Prima ci si passava davanti.
- **1-2:** la piattaforma muschiosa è un blocco pieno di pietra, non più una lastra sospesa sugli alberi. Piedi sul
  bordo dopo la buca; il muro e i gradini in fondo si salgono davvero. La buca è rimasta larga uguale.
- **1-3:** quota dei piedi allineata al bordo delle pietre nei due tratti.
- **2-3:** si sale sul muro di pietra con una scala; prima ci si camminava dentro.
- Tre rampe di gradini aggiunte al disegno (1-1, 1-2, 2-3) con pietre degli stessi muri: senza, il personaggio
  sarebbe salito a scatti su pareti verticali.
- Quattro stelle spostate in alto col suolo che le sosteneva.
- Tolte le righe orizzontali «da vecchio televisore» sopra il gioco: rigavano i fondali nuovi. La vignetta resta.
- **Editor:** mostra la scena intera, cielo compreso, con la linea del terreno al posto giusto; le stelle si mettono
  dove si vedono. Provati: disegno su un fondale, salvataggio, stella di un vecchio salvataggio (convertita al punto giusto).

**Verifica:** 84 foto, una ogni 128 pixel in tutte le aree, più 18 su gradini, ponte, cambi di quota e orli della buca
(`node tests/screens.mjs dist cartella telefono bordi`). Nessun piede nel vuoto o sepolto.
Sui gradini il terreno è una rampa: i piedi possono scostarsi di pochi pixel dallo scalino.

| Bot, 100 partite | M0 | M3 |
|---|---|---|
| bambino / distratto / cieco / corre | 100 / 88 / 99 / 100% | 100 / 85 / 97 / 100% |
| mai salto | 0% | 0% |
| stelle prese dal bambino | 6,9 | 7,3 |

Il bot ora giudica una stella «alta» rispetto al suolo sotto di lei, non a una quota fissa: il suolo non è più piatto.

![Gradini, ponte e buca](bg-m3.webp)

## M4: transizioni e parallasse (v1.11.0)

- **Passaggio d'area in dissolvenza** (0,5 s): l'ultima inquadratura sfuma nella nuova. Il suolo d'ingresso sta alla
  stessa altezza in tutte le aree e le barre restano ferme, quindi cambia solo il paesaggio. Prima scorreva via
  tutto lo schermo, barre comprese. Vale anche tra livello 1 e livello 2.
- **Parallasse:** cielo e monti lontani scorrono a un quarto della scena. Costa 34–41 KB per area.
- Fotogramma mediano 16,6 ms, 95° percentile 18,2 ms (v1.7.0: 16,7 e 17,4): 60 fps su Chromium.

**Residuo:** all'uscita dell'area 1-2 si è in cima ai gradini e nell'area 3 si riparte dalla strada. Il suolo combacia
all'ingresso, non in quel punto: la dissolvenza lo copre.

![Dall'area 1 alla 2](bg-m4.webp)

## M5: gate finale giocato (v1.12.0), su `dist/`

| | M0 (v1.7.0) | v1.12.0 |
|---|---|---|
| Ingrandimento effettivo sul canvas | 3,07–4,49× | **1,0×** |
| Mondo visibile in larghezza | 15,7–22,9% | **40,2%** in tutte le aree |
| Primo fotogramma, 10 Mbit/s 60 ms | 1,19 s, 0,84 MB | 1,64 s, **1,06 MB** (limite 2) |
| Titolo + livello 1 | 1,49 MB | **1,88 MB** |
| Sito intero | 2,08 MB | **3,04 MB** (limite 5) |
| File più pesante | 0,39 MB | 0,39 MB (limite 0,5) |
| Fotogramma mediano / 95° percentile | 16,7 / 17,6 ms | 16,7 / 18,7 ms (60 fps) |
| Bambino / distratto / cieco / corre | 100 / 88 / 99 / 100% | 100 / 88 / 95 / 100% |
| Mai salto | 0% | 0% |
| Testi sovrapposti o tagliati | 0 su 99 | 0 su 99 |
| Errori in console | 0 | 0 |

Il peso è cresciuto, dentro i limiti: è il prezzo dei fondali nuovi. Il bot cieco perde 4 punti (soglia 90%):
il ponte e i gradini cambiano dove atterra chi salta a caso.

**Giocato** da cima a fondo, entrambi i livelli, fino alla vittoria: tutti e cinque gli eroi col tocco a 390×844,
papà e Famiglia con la tastiera a 1280×800. Giocava uno script con tasti e tocchi veri, non una persona.
**WebKit** (motore di Safari), 390×844: titolo, selezione e inizio partita, nessun errore.
`npm run test:all` verde, `wrangler deploy --dry-run` pulito. Niente pubblicato.

Rifiniti in questo passaggio: `+1` e `COMBO` appaiono sopra la testa e non più sul petto; bordo dei monti nell'area 1-1.

![Telefono, primo punto](bg-m5-a.webp)
![Telefono, secondo punto](bg-m5-b.webp)
![Computer](bg-m5-computer.webp)

### Residui

1. **iPhone vero:** fluidità e memoria non si misurano qui. Le scene sono più grandi: se scatta, si vede nei primi
   secondi di ogni area.
2. **Personaggi più piccoli:** papà passa da 85 a 61 px di altezza su iPhone. È il prezzo per vedere il 40% del mondo.
3. **Molto cielo** in verticale: le righe dipinte sono basse, sopra c'è cielo aggiunto.
4. **Monete, cuore e una stella dipinti** nei fondali non si raccolgono: erano già così negli originali.
5. **Cartello «RAGAZZINI BULLI»** attaccato allo sprite di quel nemico quando sta fermo, a volte allo specchio.
   È nell'arte originale dei personaggi e c'era già: fuori da questo pass, ma ora si nota di più.
6. **Foglie, tegole e pietre** da vicino sono interpretate dal modello AI, non dipinte a mano.
7. Le bande di roccia sotto il suolo e le cime degli alberi sono aggiunte: vedi `art/README.md`.

### Due minuti su iPhone

In ogni area: niente quadretti, piedi sulla pietra, nessuno scatto entrando.

1. **Titolo:** badge `v1.12.0`, campanile e cielo netti dietro la famiglia.
2. **1-1:** il cartello «A casa è dove siamo insieme» si legge. Sali i gradini e attraversa il ponte: i piedi seguono l'arco?
3. **Passaggio alla 1-2:** il paesaggio sfuma, le barre restano ferme.
4. **1-2:** la buca si vede in tempo? Dopo la buca sali i due gruppi di gradini fino all'arco.
5. **1-3:** bandiera e monti lontani; correndo, i monti scorrono più piano.
6. **2-1:** la casa: tegole e tende a righe nitide.
7. **2-2:** auto e sbarra; il marciapiede scende sulla strada e risale.
8. **2-3:** sali la scala e cammina sul muro, sotto le stelle.
9. **2-4:** cancello e strada, fino al traguardo.
10. **Un bambino:** trova il suo eroe a colpo d'occhio, ora che è più piccolo?
