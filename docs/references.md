# Provenienza degli asset esterni

## OpenFX

Effetti generati con **OpenFX** di Selim.py, https://github.com/selimagirel/OpenFX, licenza MIT (testo sotto).

- **Versione:** OpenFX non mostra un numero; commit `79164db5d6ea56dadcb305ad8a7e21b95388cf97` del 25 dicembre 2026.
- **Data di esportazione:** 26 dicembre 2026, per tutti.
- **Come:** l'editor vero, aperto da una copia locale di quel commit. `tools/fx/export.mjs` imposta i comandi dell'ispettore,
  preme «Export FX» e controlla che il JSON uscito dica le stesse impostazioni. Nessun disegno ritoccato a mano.
- **Dove:** in `art/fx/<nome>/` foglio e JSON come usciti; in `project/assets/fx/` il foglio unico del gioco, ritagliato e a
  16 colori per effetto (`npm run fx`). Impostazioni esatte in `tools/fx/recipes.json`.
- **Cosa NON è entrato:** il personaggio Onyx, le armi e le icone dell'Armory, pannelli e schermate, i caratteri.
  I preset «Dash» e «Ground Pound» stanno nella raccolta Attack, ma non contengono armi e l'esportazione non contiene il personaggio.

| Nome | Preset | Dove si vede | Colori, al posto degli originali | Impostazioni | Fotogrammi usati |
|---|---|---|---|---|---|
| `stella` | Starfall | stella raccolta; anche stella e cuori della barra, pulsanti dei menu | oro delle stelle: `#7a2e00` `#ff8e00` `#ffd23f` `#ffec56` `#fff4d6` `#ffffff` | 256 px, 36 a 30 fps, glow 70%, particelle 160%, seed 2 | 23–35, uno ogni 2 |
| `atterra` | Solar Flare | polvere di salto e atterraggio | crema e pietra del selciato: `#a98a76` `#d3b08c` `#ecd0a4` `#f6e3c2` `#fff4d6` `#fff4d6` | 128 px, 36 a 30 fps, glow 0%, particelle 30%, seed 2 | 16–34, uno ogni 2 |
| `papa` | Ground Pound | SPINTA di Papà | azzurro di Papà `#32b4ea`: `#1b5f8f` `#32b4ea` `#5cc8f2` `#8fdcfa` `#dff4ff` `#ffffff` | 256 px, 36 a 30 fps, glow 100%, particelle 120%, seed 1 | 16–33, uno ogni 2 |
| `scia` | Dash | scia della corsa | crema `#fff4d6`: `#8a6a62` `#d9b78c` `#f3dcb4` `#fff4d6` `#fff4d6` `#ffffff` | 256 px, 36 a 48 fps, glow 15%, particelle 60%, seed 1 | 6–30, uno ogni 2 |
| `teen` | Dash | SCATTO | giallo del Teen `#ffbf38`: `#a85a00` `#ff9a1f` `#ffbf38` `#ffe17a` `#fff4d6` `#ffffff` | 256 px, 36 a 48 fps, glow 110%, particelle 180%, seed 4 | 6–30, uno ogni 2 |
| `nuvola` | Solar Flare | nemico sconfitto | lilla del tema: `#8d7bc0` `#b9a8ea` `#dcd0ff` `#f3edff` `#fff4d6` `#ffffff` | 192 px, 36 a 30 fps, glow 30%, particelle 100%, seed 5 | 12–34, uno ogni 2 |
| `colpito` | Starfall | eroe colpito | rosa pericolo `#ff5b78`: `#7a1f3d` `#c8325c` `#ff5b78` `#ff9db1` `#ffd6de` `#fff4d6` | 256 px, 36 a 30 fps, glow 40%, particelle 100%, seed 7 | 23–35, uno ogni 2 |
| `lanterna` | Soul Lantern | punto di ripartenza | arancio dei lampioni: `#5a2e10` `#a85a18` `#ff9a1f` `#ffd23f` `#fff0a8` `#fff4d6` | 192 px, 36 a 24 fps, glow 70%, particelle 100%, seed 1 | 2–34, uno ogni 2 |
| `festa` | Starfall | livello finito e vittoria | rosa, oro, verde del tema: `#2f234d` `#ff5b78` `#ff5b78` `#ffd23f` `#67d96b` `#fff4d6` | 256 px, 36 a 24 fps, glow 30%, particelle 200%, seed 9 | 23–35, uno ogni 2 |
| `mamma` | Lotus Pulse | DOPPIO SALTO | rosa di Mamma `#ff6f91`: `#a5264f` `#e0476f` `#ff6f91` `#ffb3c5` `#fff0b8` `#fff4d6` | 192 px, 36 a 30 fps, glow 60%, particelle 120%, seed 1 | 3–34, uno ogni 2 |
| `bimbo` | Ghostwing | PLANATA | verde del Bimbo `#56de61`: `#0f6b2c` `#1fae43` `#56de61` `#a6f7a0` `#e6ffd6` `#fff4d6` | 192 px, 34 a 24 fps, glow 40%, particelle 60%, seed 1 | 12–22, uno ogni 2, avanti e indietro |
| `cuore` | Heart Break | cuore perso nella barra | rosso dei cuori `#ef4874`: `#240f2c` `#7a1f3d` `#c42a55` `#ef4874` `#ff9db1` `#fff4d6` | 128 px, 36 a 30 fps, glow 50%, particelle 100%, seed 1 | 8–31, uno ogni 2, solo il terzo cuore |

### Licenza MIT di OpenFX

MIT License

Copyright (c) 2026 Selim.py

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
