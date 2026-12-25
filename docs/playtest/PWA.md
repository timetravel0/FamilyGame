# Il gioco sulla schermata Home, anche senza rete (v1.15.0)

Work order: `docs/opus-prompt-pwa.md`.

## M0 — Com'era (v1.14.0, commit fdc3f47)

| | Misura |
|---|---|
| `dist/` | 40 file, 3,06 MB |
| Prima di giocare si scaricano | 2,97 MB, 34 richieste |
| Dalla rete durante la partita | niente |
| A freddo, 10 Mbit/s e 40 ms, mediana di 5 | si gioca dopo 3116 ms, prima immagine a 160 ms |
| Al ritorno, stesse condizioni | 1007 ms |
| Senza rete | non si apre |

**Giocato** a 390×844 con tocchi veri: titolo, scelta, livello 1 in 14 s, livello 2, vittoria. Nessun errore.
`npm run test:all` verde.

Diverso da come lo raccontava il prompt:

- **Audio:** non ci sono file, i suoni li fa il codice.
- **Progressi:** il gioco non ne salva. Sul dispositivo restano i disegni e i terreni dell'editor
  (`familygame-sprites`, `familygame-terrain`) e le scelte dei comandi (`familygame-comandi`): sono questi i
  salvataggi che un aggiornamento non deve toccare.
- **Verso del telefono:** si gioca in verticale e in orizzontale, non solo in orizzontale.

## M1 — Icona e invito

- `project/manifest.webmanifest`: nome, italiano, schermo intero, viola del gioco, orizzontale.
- Icone 180, 192, 512 e una per Android che ritaglia i bordi: Lollo davanti al paese, solo pixel già dipinti
  (`tools/optimize-art.mjs`). Anche la 180 è rifatta: mostrava la scritta della maglia, ora si ferma sopra.
- Nel titolo, una volta sola: «Per i grandi: tocca Condividi, poi «Aggiungi alla schermata Home»». Solo su iPhone
  e iPad; dove il browser sa farlo da solo c'è il pulsante **Aggiungi**. Chi lo ignora gioca con un tocco come prima.

Prove: `tests/app.mjs`, 15 controlli; due schermate in più in `tests/layout.mjs`, 195 combinazioni, 0 problemi.

## M2 — Senza rete

- **Con la rete vince sempre il sito.** La pagina si chiede al server; solo se non risponde entro 4 s, o dà errore,
  si usa la copia.
- **Tutto o niente.** La build scrive in `sw.js` l'elenco letto da `dist/` (39 file, 3,16 MB) e una sola impronta, tipo
  `1.15.0-8c1748ced8`, in pagina, codice e service worker. Se un file dichiara un'altra versione o ha un peso diverso,
  non si tiene niente e si riprova alla visita dopo.
- **Diverso da Tennis:** l'impronta segue il contenuto, non solo il numero. Se si pubblica una correzione senza alzare
  la versione, i bambini la ricevono lo stesso.
- **Le immagini non si riscaricano:** la copia parte a titolo aperto e prende quelle già arrivate. A un
  aggiornamento di solo codice passano poche centinaia di KB.
- **Editor fuori:** né copiato né tenuto. Dall'icona, senza rete, il pulsante Editor riporta al gioco.
- Se il codice non arriva alla prima visita ora compare **Riprova**: prima la barra restava ferma a zero.

## M3 — Aggiornare senza disturbare

- La versione nuova si scarica in disparte e **aspetta**. L'avviso «Nuova versione pronta» con **AGGIORNA** c'è solo
  nel titolo e nella scelta dell'eroe: mai in partita, mai in pausa.
- Si controlla quando l'app torna davanti e quando si torna al menu, perché su iPhone un'app può restare aperta per giorni.
- Se un bambino tocca AGGIORNA e un attimo dopo sta già giocando, la partita resta e l'avviso torna al menu dopo.
- **Spegnimento:** `OFFLINE = false` in `project/version.js`, spiegato nel README e provato: la copia sparisce, i salvataggi no.
- `_headers`: `sw.js` e manifest mai tenuti; immagini e font per un anno come prima.

## M4 — Prove e misure (v1.15.0)

| | v1.14.0 | v1.15.0 |
|---|---|---|
| Si gioca a freddo, 10 Mbit/s e 40 ms, mediana di 5 | 3127 ms | 3124 ms |
| Si gioca al ritorno | 1014 ms | 935 ms |
| Prima immagine | 160 ms | 152 ms |
| Senza rete | non si apre | si gioca tutto |
| Copia sul telefono | — | 39 file, **3,16 MB** (limite 50) |
| `dist/` | 40 file, 3,06 MB | 46 file, 3,26 MB |

Tempi rimisurati uno dopo l'altro sullo stesso computer (`node tests/load.mjs`): per questo la v1.14.0 differisce di
pochi millesimi da M0.

`npm run test:all`, tutto verde: «Tutto a posto: v1.15.0», «247 combinazioni, 0 problemi», 95 controlli `ok`, 0 errori.
Difficoltà identica a prima: bambino 100%, distratto 90%, salti a caso 90%, corre 100%, mai salto 0%.

**Senza rete** (`tests/offline.mjs`, server spento davvero): si ricarica, livello 1 giocato col tocco dall'inizio alla fine
in 14 s, poi il livello 2 fino alla vittoria. Rete che non risponde: si parte dopo 4,9 s.

**Aggiornamento** (`tests/update.mjs`, build vere di altre versioni): arriva in partita e il livello si finisce; avviso
solo al menu; dopo AGGIORNA comandi, terreno e disegno dell'editor sono identici. Provati anche: chi ignora l'avviso, due
schede, pubblicazione a metà, immagine troncata, copia cancellata dal telefono, spegnimento e riaccensione.

**Fuori dalla suite, a mano:** `wrangler dev` (runtime di Cloudflare) con intestazioni e indirizzi veri, poi spento;
WebKit, il motore di Safari: copia completa, gioco senza rete, aggiornamento dal menu con le preferenze intatte.

Nessuno stop point raggiunto.

### Residui

1. **iPhone vero:** WebKit su computer non è Safari su iPhone. Icona, modalità aereo e ritorno dopo giorni li prova Daniele.
2. **L'icona ha una memoria sua.** Va aperta una volta con la rete, altrimenti senza rete non parte.
   I disegni fatti in Safari non passano da soli.
3. **Orizzontale:** il manifest lo chiede come da prompt. iPhone lo ignora e si gioca nei due versi; su Android
   l'app installata resta in orizzontale. Per averli entrambi: `"orientation": "any"`.
4. **Partita a metà:** il gioco non salva a che punto si è, era già così. Se il telefono chiude l'app si ricomincia.
5. **Invito mostrato una volta sola:** se il primo ad aprire è un bambino, il genitore non lo vede. Le istruzioni sono nel README.
6. **Pubblicazione** non verificata da qui: vale il badge `v1.15.0` sul sito.

### Tre minuti su iPhone

1. Safari, apri il gioco: badge `v1.15.0`, l'invito compare sotto il logo. *Condividi → Aggiungi alla schermata Home*.
2. L'icona è Lollo davanti al paese, il nome è «Famiglia». Aprila con la rete e aspetta dieci secondi nel titolo.
3. Chiudi l'app del tutto. **Modalità aereo**, Wi-Fi spento. Apri l'icona: si gioca il livello 1 fino in fondo?
4. Gira il telefono: pulsanti lontani da tacca e barra in basso, anche senza la barra di Safari?
5. In pausa scegli *Salto a sinistra*. Alla prossima versione: avviso nel menu, AGGIORNA, e il salto è ancora a sinistra.
