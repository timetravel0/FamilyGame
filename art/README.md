# Originali

I disegni originali, mai modificati e mai pubblicati. `npm run art` ne ricava le versioni
leggere in `project/assets/` (vedi `tools/optimize-art.mjs`).

- `level.png`, `level2.png`: sfondi dipinti, una riga per area (il gioco usa i derivati in `scenes/`, sotto)
- `character-sprites/`: fotogrammi di famiglia e nemici, ricavati da `sprite_v2.png` ed `enemies.png`
- `screen.png`, `char_selection.png`: tavole di riferimento (da `screen.png` viene il logo)

# Derivati: `scenes/`

Non sono originali. Sono i fondali del gioco dalla v1.9.0, ricavati da `level.png` e `level2.png`
con `tools/scenes/` (passi e comandi nel suo README) e pubblicati in versione compressa.

| Parte | Origine |
|---|---|
| Tutto ciò che stava nelle righe dipinte | **originale ingrandito con AI**: Real-ESRGAN x4plus, ridotto a 1,75×. I dettagli fini (foglie, tegole, pietre) sono interpretati dal modello |
| Scritte dei cartelli | originale ingrandito con Real-ESRGAN x4plus anime 6B; testi verificati uno per uno |
| Cime degli alberi sopra la vecchia riga | **aggiunte**: ciuffi copiati dalla stessa chioma, poi ingranditi con lei |
| Suolo sotto la vecchia riga | **aggiunto**: pietre dello stesso disegno, scurite |
| Gradini (aree 1-1, 1-2, 2-3) | **aggiunti**: pietre e mattoni dei muri 1-2 e 2-3 |
| Cielo e monti lontani (`sky-*`) | cielo originale del livello 1 ritagliato e ingrandito 2,2× rispetto alla scena; al livello 2 con i colori del cielo del livello 2 |
| Tre quadratini di colore fuori posto nell'area 2-2 | **coperti** con la collina accanto: erano difetti dell'originale |

Nessuna immagine è stata generata da una descrizione testuale.

# Effetti: `fx/`

Fogli e JSON come usciti dall'editor OpenFX, uno per effetto. Si rifanno con `tools/fx/export.mjs`; provenienza in `docs/references.md`.

## Nemici v1.17 · 27 dicembre 2026

Disegno procedurale originale scritto da Codex in Python/Pillow, senza modello
di generazione immagini né ritocchi successivi. Da radice, python3 tools/enemies.py
poi npm run art. Palette, coordinate intere, tratti e forme in enemies.py, RGBA
56×56 senza antialias, sinistra riflessa. Le strisce nei playtest sono a 1× e 4×
(nearest). Per ripristinare anche motore e atlante usare il commit M0 71ad420.

## Fondali M2 · 27 dicembre 2026

In `tools/scenes/compose.py` ho tracciato le creste nascoste da 18 monete,
una stella e un cuore. Nessun ritocco manuale dei WebP. Nel livello 1 i pendii
provengono dalla riga 1-3 di level.png, riflessi e ricampionati per 1-2.
Nel livello 2 il bordo usa i pixel subito sotto la fila nella stessa riga
di level2.png. Raccordo di sei pixel ai lati e in basso. Sopra la cresta
appare il cielo originale separato. La bandiera e i fregi sui cartelli restano.

Python 3.12, NumPy 1.26.4, OpenCV 4.11, PyTorch 2.2.2 su CPU.
Real-ESRGAN x4plus (cartelli x4plus anime 6B), filtro gaussiano σ 1,
tasselli da 148 con margine 14, riduzione a 1,75× e WebP qualità 96.
Il dettaglio fine è inventato dal modello. Compressione per il sito in
`tools/optimize-art.mjs` a qualità 88, alpha 90. Comandi in
[tools/scenes](../tools/scenes/README.md).

## Maglia del Bimbo · 27 dicembre 2026

In fase di impacchettamento, plainShirt in tools/optimize-art.mjs sostituisce
le lettere poco leggibili sulla maglia con una sfumatura blu di otto toni.
Riquadri per posa impostati a mano, coordinate riflesse a sinistra,
alpha invariata. Elaborazione RGBA in Node con Sharp, senza generazione
di immagini. I PNG originali restano intatti.
