# Fix & polish: diario di prova

Un capitolo per milestone. Misure su Chromium (390×844 touch, 1280×800 tastiera);
quello che solo un iPhone vero può dimostrare è dichiarato tra i residuali.

## M0 — Baseline (build `96adabf`, badge v1.0)

| Misura | Valore |
|---|---|
| Primo fotogramma (10 Mbit/s, 60 ms, cache vuota) | 8,06 s |
| Trasferiti prima del titolo | 9,16 MB in 131 richieste (font Google inclusi) |
| Errori in console (gioco) | 2 (`/api/terrain`, `/favicon.ico`) |
| Errori in console (editor) | 3 tipi (`/api/terrain`, `/api/sprites`, `/favicon.ico`) |

Bot ingenui sul codice vero (`updateGame`, 60 passi/s, 40 partite per eroe, mai
abilità). "Finisce" = arriva al livello 2.

| Bot | Finisce il livello 1 | Durata media | Vite perse | Morti in buca / da nemico (papà, 40 partite) |
|---|---|---|---|---|
| bambino (destra, salto in ritardo) | 13% | 9,6 s | 2,6 su 3 | 104 / 2 |
| cieco (destra, salti a caso) | 3% | 7,9 s | 3,0 su 3 | 101 / 18 |
| corre (come bambino, con corsa) | 35% | 9,0 s | 2,0 su 3 | 77 / 5 |
| solo destra (mai salto) | 0% | 8,4 s | 3,0 su 3 | 58 / 62 |

### Difetti del work order: tutti riprodotti

1. HUD: `LIVELLO` sotto `STELLE`, Editor sopra le vite, obiettivo contro
   `SALTO PRONTO`, suggerimenti coperti dai pulsanti touch.
2. Selezione: la carta Famiglia esce a destra; le teste coprono i nomi sulle carte.
   Il disaccordo targhetta/carta **non** si è riprodotto con le frecce (5 su 5 coerenti).
3. Titolo piatto, istruzioni da tastiera al tocco, `ESC — Pausa` fuori dal riquadro.
4. Livello 1 letale: la causa è la buca dell'area 2, non i nemici.
5. Peso: vedi tabella.
6. 404 in modalità statica.
7. Badge v1.0, nessun test, nessuna forma di deploy.

### Difetti nuovi trovati giocando

- **Fuga fuori schermo.** Il bordo destro scatta solo con l'eroe a terra e il limite
  è la larghezza dell'intero livello: chi salta sul bordo corre invisibile fino a
  x=14050 in un'area larga 4730 e resta lì finché scade il tempo.
- **Dieci stelle = partita finita.** Raccogliere tutte le stelle del livello 1 chiude
  la partita con la vittoria: il giocatore migliore non vede mai il livello 2.
- **Livello 2 col terreno del livello 1.** Terreno a y=1402 invece di ~1041: l'eroe è
  sepolto a metà sotto la barra, con la buca del livello 1 ereditata.
- **Buca più larga del disegno.** Il vuoto (560–1120) copre anche il gradino d'erba
  dipinto (592–1015): si cade dove il disegno mostra terra. Si rinasce sul ciglio,
  senza rincorsa sufficiente a saltare 1724 px: da qui le morti a catena.
- **Stelle ammassate.** Tutte nel primo quarto di ogni area, prese camminando.
- **L'editor perde il lavoro.** Gemme e nemici spariscono al ricaricamento (2 → 0), e
  comunque il gioco li ignora.

![Telefono](m0-telefono.webp)
![Desktop](m0-desktop.webp)
![Livello 2 ed editor](m0-livello2-editor.webp)

## M1 — HUD e layout (v1.1.0)

**Causa della classe di difetti:** i testi del canvas erano scritti a coordinate fisse,
senza sapere quanto fossero larghi. Ora ogni testo passa da `ui.js`, dichiara un
riquadro e si adatta; un registro permette di verificare i riquadri a macchina.

- Barra alta: livello/area, stelle, tempo, vite in quattro colonne. Messaggio e combo impilati.
- Barra bassa: obiettivo a tutta larghezza, avanzamento, punti, abilità col suo stato.
- Editor e Pausa fuori dal canvas; Editor assente durante la partita.
- Controlli touch in uno spazio riservato: non coprono più il gioco. In orizzontale ai lati.
- Selezione: cinque carte intere, Famiglia in due file; carta, targhetta e statistiche
  leggono lo stesso indice. ◀ ▶ e il pulsante grande funzionano anche qui.
- Pausa, fine partita e vittoria hanno pulsanti veri, con testi diversi per tocco e tastiera.
- Icone disegnate a pixel o SVG al posto dei glifi (⏸ ⚡ ◀ su iPhone diventano emoji).
- Font inclusi nel sito (OFL): nessuna richiesta a Google.
- `R` azzerava la partita all'istante, accanto a `E` (cambia eroe): ora vale solo in pausa.
- Pausa automatica se la pagina va in secondo piano.

**Verifica:** 9 formati (360×640, 390×844, 390×664, 430×932, 844×390, 667×331,
820×1180, 1280×800, 1366×600) × 11 schermate = 99 combinazioni, 0 sovrapposizioni o tagli.
Testo minimo a 390×844: 13,9 px. Partita giocata con multitouch e con tastiera.

**Residuo:** in orizzontale su iPhone SE (667×331) il testo minimo scende a 8,9 px;
in verticale è comodo ovunque.

![390](m1-390.webp)
![Altri formati](m1-layout.webp)

## M2 — Titolo all'altezza del gioco (v1.2.0)

- Fondale: la striscia dipinta del livello 1. Famiglia sul selciato con gli sprite del gioco;
  a turno qualcuno salta.
- Logo: ritaglio rettangolare di `screen.png` (disegno originale già nel repository), nessun ritocco.
- Un solo invito: `TOCCA PER GIOCARE` al tocco, `PREMI INVIO PER GIOCARE` da tastiera.
  Sul titolo i controlli touch non compaiono.
- Stesso fondale anche nella selezione; via i rettangoli piatti. Badge versione visibile.

**Verifica:** 99 combinazioni, 0 problemi. Prima / dopo / gioco / desktop:

![Titolo](m2-titolo.webp)

**Residuo:** gli sprite hanno un alone di pixel bianchi (scontorno originale), più visibile
ingranditi. È arte esistente: non l'ho toccata.

## M3 — Un livello 1 che un bambino finisce (v1.3.0)

Stessi bot, stessi 100 semi, prima e dopo (papà, primo tentativo, mai abilità):

| Bot | Finisce prima | Finisce ora | Vite perse prima (su 3) | ora (su 5) | Stelle ora |
|---|---|---|---|---|---|
| bambino | 20% | **100%** | 2,4 | 0,1 | 6,9 su 10 |
| distratto (ignora 1 pericolo su 3, reagisce tardi) | 12% | **88%** | 2,8 | 1,9 | 6,5 |
| cieco (salti a caso) | 10% | **99%** | 2,8 | 1,2 | 6,2 |
| corre | 27% | **100%** | 2,3 | 0,4 | 6,6 |
| solo destra, mai salto | 0% | **0%** | 3,0 | 5,0 | 3,0 |

Chi non salta non passa: il livello resta un gioco. Nessun bot prende tutte le stelle.
Partite vere col multitouch: i cinque eroi finiscono il livello 1; Famiglia arriva alla vittoria.

**Correzioni**
- Bordo destro valido anche in salto; limite di movimento = larghezza dell'area.
- Buca pari al vuoto dipinto (da 1724 a 323 unità) e terreno riallineato al disegno ovunque.
- Chi cadeva e passava sotto il bordo opposto veniva riportato su: ora la parete ferma,
  con un appiglio di 130 unità per i salti di poco corti.
- Si rinasce in un punto con almeno 420 unità di rincorsa, 2 s di invulnerabilità lampeggiante.
- Game over: `RIPROVA DALL'AREA n`, vite piene e stelle conservate.
- Velocità: camminata 1580→950, corsa 2080→1450; in aria non si accelera più oltre il passo.
- Livello 1: nemici al 60% della velocità, preavviso d'attacco ×1,6, posizioni fisse.
- Stelle distribuite su tutte le aree e più grandi; quelle alte insegnano a saltare prima
  del primo nemico, altre stanno sopra monete e cuori dipinti.
- Tutte le stelle non chiudono più la partita. Conteggio per livello nella barra, 20 in totale.
- La famiglia segue chi guida (prima camminava davanti e cadeva per prima, costando vite).
- **Livello 2:** strisce ritagliate da `level2.png` dove finiscono davvero le righe dipinte
  (288/236/234/255 px invece di 256 fissi). Nessun pixel ridisegnato. Ha di nuovo il suo terreno.

![Gioco](m3-gioco.webp)
![Tutte le aree](m3-aree.webp)

**Residui**
- I bot imitano un bambino, non lo sono: il ritmo va confermato con un bambino vero.
- Il livello 2 non ha buche e ha un nemico per area: tutti i bot lo finiscono, anche chi non
  salta (4 vite su 5). Prima l'area 4 non ne aveva nessuno: ne ho aggiunto uno di tipo esistente.
  Renderlo più duro è una scelta di design, fattibile dall'editor.

## M4 — Peso e caricamento (v1.4.0)

| Misura (390×844, cache vuota) | M0 | Ora | Obiettivo |
|---|---|---|---|
| Primo fotogramma, 10 Mbit/s 60 ms | 8,06 s | **1,01 s** | — |
| Trasferiti al primo fotogramma | 9,16 MB | **0,82 MB** | < 2 MB |
| Titolo + livello 1 | 9,17 MB, 130 richieste | **1,49 MB, 21** | — |
| Gioco intero, livello 2 compreso | 9,17 MB | **1,99 MB, 25** | < 5 MB |
| File più pesante | 0,88 MB | **0,39 MB** | < 500 KB |

- Sfondi in WebP qualità 92 alla risoluzione originale; 114 sprite in due fogli WebP quasi
  senza perdita (46,5 dB, trasparenza esatta). I fotogrammi specchiati identici si salvano una volta.
- Nessun ridimensionamento: gli originali sono già più piccoli di come appaiono.
- Differenza sul canvas rispetto ai PNG: 38,4 dB (livello 1), 41,6 dB (livello 2), invisibile a occhio.
- A tappe: titolo, poi resto del livello 1 mentre si sceglie l'eroe, poi livello 2 dall'area 2.
- Rete assente: il tempo di gioco si ferma, si riprova da soli, si riprende.
- Tutti gli originali sono in `art/`, intatti e non pubblicati. `npm run art` rigenera gli asset.
- L'editor usa gli stessi file del gioco; i salvataggi precedenti vengono convertiti.

Sinistra PNG, destra WebP:

![Qualità](m4-qualita.webp)

**Residui:** WebP richiede iOS 14 o successivo. I tempi su rete cellulare vera vanno provati su iPhone.
I disegni personalizzati sulle vecchie strisce del livello 2 non sono recuperabili: il ritaglio è cambiato.

## M5 — Statico e onesto (v1.5.0)

- **Zero errori in console** servito staticamente, gioco ed editor. Il sito non tenta più `/api/*`:
  `runtime.js` dice se un server c'è (falso nel sito statico, vero solo da `node server.js`).
- Gioco ed editor salvano e leggono da un unico modulo, `storage.js`.
- L'editor mostra dove si salva: `Solo questo dispositivo` oppure `Server di sviluppo`, e spiega
  cosa significa. Segnala le modifiche non salvate e, se lo spazio è pieno, dice che **non** ha salvato.
- `Esporta file` / `Importa file`: terreno, stelle, nemici e disegni in un solo file. File rotti rifiutati.
- Stelle e nemici modificati restano dopo il ricaricamento e il gioco li usa davvero (in M0: persi e ignorati).
- Sul titolo la versione diventa `v1.5.0 modificata` se su quel dispositivo ci sono modifiche.
- Editor utilizzabile a 390 px, senza scorrimento orizzontale, in italiano, con `Torna al gioco`.
- Server: limite dei dati alzato da 100 KB a 30 MB (un disegno di sfondo veniva rifiutato).

**Verifica:** 15 controlli automatici (disegna un buco, aggiungi stella e nemico, ridisegna uno sprite,
salva, ricarica, gioca, esporta, cancella, importa, spazio pieno), passati sia statico sia con Express/SQLite.

![Editor](m5-editor.webp)

**Residui:** il browser concede circa 5 MB: due o tre sfondi ridisegnati lo riempiono (l'editor lo dice).
Safari può cancellare i dati di un sito non visitato da 7 giorni: per questo c'è l'esportazione.

## M6 — Forma del deploy e rete di sicurezza (v1.6.0)

- `npm run build` produce `dist/`: 32 file, 2,08 MB, solo ciò che va online. Si ferma se le versioni non
  coincidono, se un file supera 500 KB, se il totale supera 5 MB, se manca un file citato o se una pagina
  carica risorse da altri siti.
- `wrangler.jsonc`: Worker statico `familygame`, indirizzi puliti, pagina 404 in italiano.
- `npm test`: 15 controlli su `dist/` in Chrome, al primo errore in console fallisce.
  `npm run test:all` aggiunge layout (99 combinazioni) e difficoltà (500 partite).
- Provato nel runtime Cloudflare **locale** (`wrangler dev`) e con `wrangler deploy --dry-run`:
  HTML e JS rivalidati, asset e font `immutable` per un anno, `/terrain-editor` pulito, 404 corretto.
  Prima visita 1,47 MB, seconda visita **3 KB**.
- `README.md` alla radice; `SOLUTION.md` aggiornata a come funziona ora.

**Non fatto, per scelta:** nessun Worker creato, niente pubblicato.

## M7 — Gate finale (v1.7.0), su `dist/`

| | M0 | v1.7.0 |
|---|---|---|
| Trasferiti al primo fotogramma | 9,16 MB | **0,84 MB** |
| Titolo + livello 1 | 9,17 MB | **1,49 MB** |
| Richieste (titolo + livello 1) | 130 | **22** |
| Primo fotogramma, 10 Mbit/s | 8,06 s | **1,13 s** |
| Bambino simulato finisce il livello 1 | 20% | **100%** |
| Distratto / cieco / corre | 12 / 10 / 27% | **88 / 99 / 100%** |
| Mai un salto | 0% | **0%** |
| Errori in console, gioco / editor | 2 / 3 tipi | **0 / 0** |
| Combinazioni con testi sovrapposti o tagliati | presenti ovunque | **0 su 99** |

Primo fotogramma e peso sono leggermente sopra i valori di M4 (1,01 s e 0,82 MB) per i moduli aggiunti in M5.

**Giocato**
- Tocco, 390×844: titolo, ognuno dei cinque eroi finisce il livello 1 ed entra nel 2; Famiglia fino alla vittoria;
  game over nella buca, `RIPROVA DALL'AREA 2`, stelle conservate; editor aperto, modificato, ricaricato, esportato, importato.
- Tastiera, 1280×800: partita intera fino alla vittoria in 44 s, nuova partita con Invio; le quattro abilità una per una.
- **WebKit** (motore di Safari) con profili iPhone 14, iPhone SE e iPhone 14 orizzontale: titolo, selezione, gioco,
  editor; nessun errore, nessuna sovrapposizione.

![WebKit](m7-webkit.webp)

### Cosa resta da dimostrare o decidere

1. **iPhone vero**: fluidità, audio, gesti di sistema vicino ai bordi, area sicura. In questo ambiente WebKit
   gira senza scheda grafica (10 fps, come la build originale): la fluidità non è misurabile qui.
2. **Un bambino vero**: i bot sono un'approssimazione.
3. **Livello 2 facile**: nessuna buca, un nemico per area. Lo finisce anche chi non salta mai.
4. **Alone bianco** attorno agli sprite: è nello scontorno originale, non toccato.
5. **iPhone SE orizzontale**: testo minimo 8 px.
6. **Aspetti decisi qui e reversibili** in `config.json`: velocità, 5 vite, posizioni di stelle e nemici.

### Prova di due minuti su iPhone

1. Apri l'indirizzo in Safari: il titolo dipinto appare entro un paio di secondi, badge `v1.7.0`.
2. Tocca, scegli Lollo con ▶, premi GIOCA: niente è tagliato o coperto.
3. Tieni ▶ e premi SALTA con l'altro pollice: rispondono insieme? Si sente il suono (levetta del silenzioso su)?
4. Buca dell'area 2: cadi apposta. Riparti prima del bordo, lampeggiando?
5. Finisci il livello 1. Il movimento è fluido o scatta?
6. Durante il gioco vai alla schermata Home e torna: deve essere in pausa.
7. Ruota in orizzontale: controlli ai lati, gioco al centro.
8. Aggiungi alla schermata Home e aprilo da lì: icona di Lollo, nessuna barra di Safari.
