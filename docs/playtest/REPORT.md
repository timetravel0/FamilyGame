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
