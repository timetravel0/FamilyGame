# Famiglia in Avventura — Documentazione della Soluzione

## Indice

1. [Panoramica del Progetto](#panoramica-del-progetto)
2. [Struttura dei File](#struttura-dei-file)
3. [Tema Visivo (Purple Arcade)](#tema-visivo-purple-arcade)
4. [Editor del Terreno e degli Sprite](#editor-del-terreno-e-degli-sprite)
5. [Sistema di Override degli Sprite](#sistema-di-override-degli-sprite)
6. [PixelEditor — Editor Pixel per Pixel](#pixeleditor--editor-pixel-per-pixel)
7. [Cambio Personaggio](#cambio-personaggio)
8. [Abilità Uniche per Personaggio](#abilità-uniche-per-personaggio)
9. [Riferimento Completo dei Controlli](#riferimento-completo-dei-controlli)
10. [Server e Persistenza dei Dati](#server-e-persistenza-dei-dati)
11. [Architettura Tecnica](#architettura-tecnica)

---

## Panoramica del Progetto

**Famiglia in Avventura** è un platform side-scroller a scorrimento orizzontale su canvas HTML5, in italiano, con protagonista una famiglia di quattro personaggi. Il giocatore guida la famiglia verso destra raccogliendo stelle, evitando o stordendo i nemici, e passando da un personaggio all'altro per sfruttare le rispettive abilità speciali.

Il progetto è un sito statico: nessun server è necessario. Express e SQLite restano come comodità facoltativa per lo sviluppo.

### Caratteristiche principali

- Si gioca in **verticale e in orizzontale**, a tutto schermo quando è orizzontale
- Quattro personaggi giocabili (**Papà, Mamma, Bimbo, Teen**), ciascuno con un'abilità unica
- **Editor del terreno** integrato con strumenti di disegno e un pannello sprite completo
- **Override degli sprite**: sostituisci qualsiasi immagine di gioco caricando un PNG oppure disegnando pixel per pixel
- Tema visivo **Purple Arcade** ispirato ai giochi arcade giapponesi anni '90
- Controlli touch per dispositivi mobili + tastiera per desktop

---

## Struttura dei File

```
FamilyGame/
├── README.md, SOLUTION.md
├── package.json              # comandi: dev, build, test, art, deploy
├── wrangler.jsonc            # Worker statico "familygame"
├── art/                      # disegni originali, mai modificati; art/scenes/ = fondali derivati
├── tools/                    # build.mjs, optimize-art.mjs, serve.mjs, scenes/ (fondali)
├── tests/                    # smoke, layout, touch (dita vere), bots, app, offline, update, load (tempi), screens (foto)
├── docs/playtest/            # REPORT.md e BACKGROUNDS.md: prove e misure per versione
└── project/
    ├── index.html            # pagina del gioco: layout, controlli touch
    ├── main.js               # logica: loop, fisica, schermate
    ├── controls.js           # comandi touch: stick, salto, abilità, preferenze
    ├── fx.js                 # effetti animati: un lettore per tutti i fogli
    ├── ui.js                 # testi, icone e pulsanti sul canvas
    ├── assets.js             # caricamento completo prima di iniziare, fogli sprite, disegni personalizzati
    ├── level-data.js         # unisce config, terreno e modifiche salvate
    ├── storage.js            # dove si salvano le modifiche (dispositivo o server)
    ├── runtime.js            # dice se un server c'è: falso nel sito statico
    ├── version.js            # versione, impronte, interruttore della copia senza rete
    ├── pwa.js                # copia senza rete, avviso di versione nuova, invito per la schermata Home
    ├── sw.js, sw-off.js      # service worker, e quello che lo spegne
    ├── manifest.webmanifest  # nome, icone e colori dell'app
    ├── terrain-editor.html/js
    ├── _headers, 404.html    # cache e pagina d'errore su Cloudflare
    ├── fonts/                # Press Start 2P e Baloo 2 (OFL)
    ├── server.js             # facoltativo: Express + SQLite
    └── assets/               # config.json, terrain.json, levels/, sprites/, fx/, ui/
```

---

## Tema Visivo (Purple Arcade)

### Font

Inclusi nel sito (`project/fonts/`, licenza OFL), senza richieste a terzi:

| Font | Utilizzo |
|------|---------|
| **Press Start 2P** | Titoli, UI del gioco, pulsanti editor, HUD |
| **Baloo 2** | Testo descrittivo, etichette, paragrafi |

### Token CSS (Custom Properties)

Definiti in `:root` su entrambi i file HTML:

```css
:root {
  --ink:     #2a2140;   /* testo scuro su sfondi chiari */
  --cream:   #fff4d6;   /* testo principale (bianco caldo) */
  --gold:    #ffd23f;   /* accenti dorati, titolo */
  --rose:    #ff5b78;   /* pericolo, pulsante restart */
  --panel:   #241a3a;   /* pannelli secondari */
  --panel-2: #2f234d;   /* pannelli terziari */
  --line:    #4a3a78;   /* bordi, separatori */
  --accent:  #ffb43d;   /* accento arancio-dorato */
  --good:    #67d96b;   /* conferma, successo */
}
```

### Sfondo del Body

```css
background: radial-gradient(1200px 600px at 50% -10%,
  #2a2150 0%, #160f2c 55%, #0e0a1f 100%);
```

Una griglia di puntini bianchi semitrasparenti (opacità 6%) crea la texture dell'arcade:

```css
body::before {
  background-image: radial-gradient(circle, #fff 1px, transparent 1.4px);
  background-size: 26px 26px;
  opacity: .06;
}
```

### Vignetta

**`#vignette`**, sopra il canvas: scurisce appena i bordi. Le righe da vecchio televisore sono state tolte
nella v1.10.0 perché rigavano i fondali dipinti.

### Layout: verticale e orizzontale

`layout()` in `main.js` è l'unico posto che decide misure e posizioni di canvas, barra e comandi. Gira a ogni
cambio di schermata, di input e di misura della finestra.

| | Verticale | Orizzontale (telefono, tablet, computer) |
|---|---|---|
| Canvas | 1080 × 1222 in partita, 1080 × 1440 nei menu | 900 di altezza, larghezza secondo lo schermo (rapporto 1,3–2,4) |
| Mondo | 40% dell'area | a tutto schermo, fino al 70% dell'area su iPhone |
| Barra | in alto, sopra il mondo | targhette sul cielo, dentro i margini della tacca |
| Comandi | sotto il gioco | sopra il gioco, negli angoli, appoggiati alla terra |

Girare il telefono a metà partita rilascia i comandi e mette in pausa. Su Android, in orizzontale, si chiede lo
schermo intero quando si preme GIOCA; Safari su iPhone non lo permette.
`ui.within({x, y, s}, disegna)` sposta e scala un pannello intero: pausa, game over e vittoria sono scritti una volta sola.

### Testi sul canvas

Si scrive solo con `ui.text(testo, riquadro, opzioni)`: il testo si adatta al riquadro.
Con `ui.audit = []` ogni riquadro viene registrato e `tests/layout.mjs` controlla che non ce ne
siano di sovrapposti, tagliati o coperti.

---

## Editor del Terreno e degli Sprite

Si apre da `terrain-editor.html` (pulsante **Editor** su titolo, selezione e pausa).

| Scheda | Contenuto |
|-----|-----------|
| **Terreno** | profilo del terreno, vuoti, ripristino |
| **Disegni** | galleria e pixel editor di personaggi, nemici e sfondi |
| **Stelle e nemici** | posizioni per livello e area |

In alto, sempre visibili: dove si salva (`Solo questo dispositivo` o `Server di sviluppo`), lo stato
dell'ultimo salvataggio, `Esporta file` e `Importa file` (un unico JSON con tutto).

---

## Sistema di Override degli Sprite

I disegni personalizzati si salvano come `{ "dad/idle_right": "data:image/png;base64,..." }`
(sfondi: `"level-1/2"` = livello 1, area 2) sotto la chiave `familygame-sprites`.

`assets.js` li sostituisce ai ritagli dei fogli sprite durante il caricamento. `migrateOverrides`
converte i salvataggi precedenti, che usavano il percorso dei PNG.

---

## PixelEditor — Editor Pixel per Pixel

Classe `PixelEditor` in `terrain-editor.js`. Usa due canvas interni:

| Canvas | Risoluzione | Scopo |
|--------|------------|-------|
| **source** | dimensioni originali dell'immagine | contiene i pixel effettivi |
| **display** (DOM `#pe-canvas`) | source × zoom | visualizzazione ingrandita |

### Calcolo automatico dello zoom

```javascript
_recalcZoom() {
  const maxW = container.clientWidth  - 16;
  const maxH = container.clientHeight - 16;
  this.zoom = Math.max(1, Math.min(
    Math.floor(maxW / this.w),
    Math.floor(maxH / this.h),
    16
  ));
}
```

Sprite piccoli (es. 48×64 px) vengono mostrati a zoom 7× o più; sfondi grandi a 1×.

### Strumenti disponibili

| Tasto | Strumento | Funzione |
|-------|---------|---------|
| `P` | **Matita** | Disegna un pixel (o linea Bresenham durante il trascinamento) |
| `E` | **Gomma** | Cancella pixel (imposta alpha = 0) |
| `F` | **Riempi** | BFS flood fill dal pixel cliccato |
| `I` | **Contagocce** | Preleva il colore del pixel sotto il cursore |

### Undo / Redo

Stack di `ImageData` (massimo 50 stati per direzione). `Ctrl+Z` = undo, `Ctrl+Y` o `Ctrl+Shift+Z` = redo. Pulsanti anche nella barra dell'editor.

### Griglia di pixel

Quando zoom ≥ 4 viene disegnata una griglia semitrasparente sui bordi dei pixel; quando zoom < 4 viene omessa per non appesantire la visualizzazione.

### Sfondo a scacchiera

La trasparenza (alpha < 255) è visualizzata con una scacchiera grigio chiaro/scuro da 8×8 px, come i classici editor grafici.

---

## Cambio Personaggio

### Meccanica

L'array `game.family[]` contiene sempre tutti i membri della famiglia. **`game.family[0]` è sempre il personaggio controllato**; gli altri lo seguono come follower con fisica semplificata.

Per cambiare personaggio si ruota l'array invece di tenere un puntatore separato:

```javascript
function cycleActiveCharacter(direction = 1) {
  if (direction >= 0) {
    game.family.push(game.family.shift());   // porta il secondo in testa
  } else {
    game.family.unshift(game.family.pop());  // porta l'ultimo in testa
  }
  // reset stato abilità per il nuovo leader
  game.doubleJumpUsed = false;
  game.jumpLock = false;
  game.dashTimer = 0;
  // mostra nome del nuovo leader
  spawnText(leader.x, leader.y - 150, leader.label.toUpperCase(), leader.color, 0.95);
}
```

Questo approccio rende inutile toccare il resto del codice: tutto ciò che usa `game.family[0]` funziona automaticamente.

### Indicatore visivo

Un triangolo pieno arancione sopra il personaggio corrente indica il leader:

```javascript
// Triangolo indicatore leader (drawParty)
ctx.fillStyle = ABILITIES[getActiveKey()]?.color || '#ffd23f';
ctx.beginPath();
ctx.moveTo(cx,      headY - 18);
ctx.lineTo(cx - 12, headY - 34);
ctx.lineTo(cx + 12, headY - 34);
ctx.closePath();
ctx.fill();
```

### Controlli cambio personaggio

| Input | Azione |
|-------|--------|
| `E` / `Tab` | Prossimo personaggio (avanti) |
| `Q` | Personaggio precedente (indietro) |
| Pulsante **Cambia** (touch) | Prossimo personaggio |

---

## Abilità Uniche per Personaggio

Ogni personaggio ha un'abilità distinta attivabile con il tasto `F` (tastiera) o il pulsante tondo dell'eroe (touch).

### Tabella abilità

| Personaggio | Abilità | Cooldown | Meccanica |
|-------------|---------|----------|-----------|
| **Papà** (dad) | SPINTA | 3.5 s | Onda d'urto circolare (raggio 380 px): stordisce tutti i nemici entro portata per 2.2 s con knockback |
| **Mamma** (mom) | DOPPIO SALTO | nessuno | Secondo salto mentre si è in aria, anche col pulsante del salto; attiva anche i follower in aria |
| **Bimbo** (kid) | PLANATA | nessuno | Tieni premuto `F`, l'abilità o il salto durante la caduta per limitare la velocità verticale a 360 px/s |
| **Teen** (teen) | SCATTO | 1.6 s | Impulso orizzontale istantaneo a 1.7× la velocità massima di corsa, dura 0.18 s |

### Effetti delle abilità

Solo disegno, sopra le stesse regole di sempre: anello azzurro (Papà, largo quanto il raggio della spinta), fiore rosa sotto i
piedi (Mamma), ali verdi finché plana (Bimbo), scia dorata (Teen). Vedi [Effetti](#effetti).

I nemici storditi mostrano stelle ✦ rotanti sopra la testa.

### Stato dell'abilità

Col tocco: l'anello attorno al pulsante. Con la tastiera: in basso a destra, col nome nel colore dell'eroe.

---

## Riferimento Completo dei Controlli

### Tastiera

| Tasto | Funzione |
|-------|---------|
| `↓` / `S` | Scende più in fretta |
| `←` / `A` | Cammina a sinistra |
| `→` / `D` | Cammina a destra |
| `↑` / `W` / `Spazio` | Salta |
| `Shift` | Corri |
| `F` / `K` | Attiva abilità speciale |
| `E` / `Tab` | Prossimo personaggio |
| `Q` | Personaggio precedente |
| `Esc` / `P` | Pausa / Riprendi |
| `R` | Torna al menu (solo da pausa e fine partita) |
| `Enter` | Conferma selezione nei menu |

### Touch (dispositivi mobili)

Tutto in `controls.js`, che traduce le dita negli stessi comandi della tastiera.

| Gesto | Azione |
|---|---|
| Pollice sulla metà dello stick, trascinato di poco | Cammina; lo stick nasce sotto il dito |
| Trascinato fino all'anello | Corre |
| Trascinato in basso | Scende più in fretta |
| Tocco ovunque sull'altra metà | Salta; più si tiene, più si sale |
| Mamma: tocco in aria | Doppio salto |
| Lollo: salto tenuto in caduta | Planata |
| Pulsante tondo colorato | Abilità dell'eroe; l'anello mostra la ricarica |
| **Cambia** (solo Famiglia) | Prossimo eroe |

In pausa si sceglie da che parte sta il salto e se i comandi sono grandi; la scelta resta sul dispositivo
(`familygame-comandi`). Nei menu si tocca direttamente la carta o il pulsante.

---

## Server e Persistenza dei Dati

### Stack

- **Node.js** + **Express 4**
- **better-sqlite3** (o `sqlite3` nel package legacy) per la persistenza

### Avvio

```bash
cd project
npm install
node server.js
# → http://localhost:3000
```

### API REST

| Metodo | Endpoint | Descrizione |
|--------|---------|-------------|
| `GET` | `/api/terrain` | Legge dati terreno da SQLite (null se assente) |
| `POST` | `/api/terrain` | Salva/aggiorna dati terreno (upsert id=1) |
| `DELETE` | `/api/terrain` | Cancella dati terreno (torna ai default) |
| `GET` | `/api/sprites` | Legge overrides sprite da SQLite |
| `POST` | `/api/sprites` | Salva/aggiorna overrides sprite |

### Schema SQLite

```sql
CREATE TABLE terrain (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  data       TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sprites (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  data       TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

Entrambe le tabelle usano il pattern "singleton" (`id = 1`), così c'è sempre al massimo un record.

### Quando il server viene usato

`server.js` risponde a `/runtime.js` con `HAS_SERVER = true`; nel sito statico quel file dice
`false` e nessuna chiamata a `/api/*` parte. Tutte le letture e i salvataggi passano da `storage.js`,
che scrive sempre sul dispositivo e, se c'è, anche sul server, e riferisce l'esito reale.

---

## Architettura Tecnica

### Loop di gioco (`main.js`)

```
requestAnimationFrame
  └── gameLoop(timestamp)
        ├── calcola dt (delta time, max 0.1 s)
        ├── switch(game.screen)
        │     ├── TITLE_SCREEN    → updateTitleScreen()
        │     ├── CHARACTER_SELECT → updateCharacterSelect()
        │     ├── PLAYING         → updateGame(dt)
        │     ├── PAUSED          → (solo input)
        │     ├── GAMEOVER        → (solo input)
        │     └── WIN             → updateWin(dt)
        └── draw()
              ├── drawBackground()
              ├── drawWorld()   → terrain + collectibles + effetti dietro + party + enemies + effetti davanti
              └── drawHUD()     → vite, stelle, tempo, avanzamento
```

### Fisica del personaggio

I valori stanno in `assets/config.json` (`physics`). Oggi: camminata 950, corsa 1450, stessa velocità
massima in aria e a terra, gravità 4200, salto 2200, coyote time 0,08 s, jump buffer 0,12 s.

### Vite, buche e ripartenze

- 5 vite; dopo un colpo o una caduta 2 s di invulnerabilità (`invulnerableSeconds`).
- Si rinasce nell'ultimo punto con almeno 420 unità di terreno davanti (`isSafeCheckpoint`).
- Un salto corto si aggrappa al bordo entro 130 unità (`LEDGE_GRAB`); più in basso si cade.
- Game over: `retryFromArea` riparte dall'inizio dell'area con le stelle già prese.
- `enemyPace` ed `enemyWindup`, per livello, regolano velocità e preavviso dei nemici.

### Misure e inquadratura

Tre unità, uguali in tutte le aree (`level-data.js`):

| Unità | Rapporto | Chi la usa |
|---|---|---|
| disegno | larghezza 1536 | terreno e buche; y = 0 è l'inizio della riga in `art/level*.png`, sopra è negativa |
| mondo | disegno × 1050/341 (`WORLD_SCALE`) | fisica, stelle, nemici |
| schermo | disegno × 1,75 (`VIEW_SCALE`) | canvas; i fondali hanno un pixel per pixel |

`toScreenX/Y` in `main.js` passano dal mondo allo schermo: per cambiare zoom non serve toccare la fisica,
ma le scene vanno rigenerate alla nuova misura.
`ground` in `config.json` è la y del suolo all'ingresso: allinea tutte le aree alla stessa altezza.

### Fondali

Due immagini per area in `assets/levels/`: `sky-L-A.webp`, dietro, scorre a un quarto (`PARALLAX`);
`level-L-A.webp`, 2688×1036 con il cielo trasparente. Le disegna `paintArea`, unico punto con lo smoothing acceso.
Come nascono: `tools/scenes/README.md`; cosa è originale e cosa no: `art/README.md`.
Tra un'area e l'altra `dissolveFromHere` sfuma l'ultima inquadratura.

### Terreno

Per ogni area: una linea spezzata di punti `{x, y}` in unità del disegno e i tratti solidi `solidSpans`.
Segue ciò che è dipinto: ponte, muretti, gradini. Se si sposta un gradino in `compose.py` va spostato anche in
`terrain.json`. I salvataggi dell'editor hanno una `version`: `migrateTerrain` converte i precedenti alla 4.

### Sprite e animazioni

I fotogrammi sono ritagli di due fogli WebP descritti da `assets/sprites/atlas.json`:
`"nome/stato": [x, y, larghezza, altezza, speculare]`.

### Effetti

Dodici effetti generati con OpenFX (MIT), ricolorati con i colori del gioco. Provenienza: `docs/references.md`.

| Passo | Dove |
|---|---|
| Ricetta: preset, impostazioni, colori, fotogrammi, perno | `tools/fx/recipes.json` |
| Esportazione dall'editor vero | `node tools/fx/export.mjs <cartella di OpenFX>` → `art/fx/` |
| Ritaglio e foglio unico | `npm run fx` → `project/assets/fx/` |
| Lettore: `play`, `stop`, `clear`, `update`, `draw` | `project/fx.js` |

In `main.js` ce ne sono due: `fx` nel mondo (si ferma in pausa) e `hudFx` in pixel di canvas (barra, menu, coriandoli).
Un effetto non tocca mai la fisica e non usa `Math.random`: `tests/same.mjs` confronta due versioni passo per passo.
Con «Riduci movimento» del telefono niente scia, un solo scoppio di coriandoli, la stella della barra non balza.

### Caricamento

Tutte le immagini arrivano prima del titolo (`preload` in `assets.js`): in partita la rete non serve più.
La barra conta i byte veri, con i pesi che la build scrive in `version.js`. Ogni file ha tre tentativi; dopo 15 s di
silenzio si considera perso. Se non basta compare **Riprova**, che scarica solo ciò che manca.

### Senza rete e aggiornamenti

`tools/build.mjs` calcola una sola impronta del gioco (`BUILD`, versione più contenuto) e la scrive nell'indirizzo di ogni
file di codice, in `version.js`, nella pagina e in `sw.js`, insieme all'elenco dei file letto da `dist/`. Gli asset portano
la loro impronta (`ASSET_TAG`), i font ciascuno la sua.

| Richiesta | Chi risponde |
|---|---|
| Pagina | la rete; dopo 4 s, o con un errore del server, la copia |
| Indirizzo con `?v=` | la copia, altrimenti la rete: se il file cambia cambia l'indirizzo |
| Editor | sempre la rete; senza rete si torna al gioco |

- **Installazione:** tutti i file o nessuno. Il codice deve dichiarare `BUILD`, gli altri avere il peso previsto.
- **Versione nuova:** resta in attesa. `pwa.newer` accende l'avviso solo in titolo e scelta dell'eroe; `updateNow` la attiva
  e ricarica solo se si è ancora in un menu. Se la pagina è già quella nuova si attiva in silenzio.
- **Copia cancellata dal telefono:** `controlla` la rifà alla prossima apertura.
- **Un file nuovo** in `project/` va aggiunto a `SHIP`; se non serve al gioco, anche a `NOT_GAME`.
