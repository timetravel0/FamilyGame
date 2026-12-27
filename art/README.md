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
