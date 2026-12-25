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
