# Effetti OpenFX: prove e misure

Ordine di lavoro: `docs/opus-prompt-openfx-effects.md`. Provenienza di ogni foglio: `docs/references.md`.

## M0: com'era (v1.15.0), giocando la build

**Fondali.** `docs/opus-prompt-backgrounds.md` risulta **già eseguito**, dalla v1.7.1 alla v1.12.0 (`BACKGROUNDS.md`).
Gli effetti stanno sopra quei fondali, che qui non cambiano di un byte.

**Eroi.** Papà e Mamma hanno il nome generico; gli altri due nel gioco si chiamano **LOLLO** e **TIFFY**
(`config.json`), non Bimbo e Teen come dice l'ordine di lavoro. C'erano già: non toccati, vedi i residui.

| Momento | Prima |
|---|---|
| Stella presa | scritta `+1`, `COMBO`, suono |
| Salto, atterraggio, corsa | solo il suono del salto |
| Nemico sconfitto | `KO!` e 14 quadratini colorati |
| Colpito, caduto | scritta, eroe che lampeggia, un cuore si spegne di colpo |
| Punto di ripartenza | un suono; tra un'area e l'altra `AVANTI!` |
| Livello finito | `NUOVO LIVELLO!`; alla fine il riepilogo, fermo |
| Abilità | Papà: due cerchi sottili. Mamma, Teen: una scritta. Bimbo: niente |
| Barra e pulsanti | nessuna reazione |

![Verticale](fx-m0-verticale.webp)
![Orizzontale](fx-m0-orizzontale.webp)

| Misura di partenza | v1.15.0 |
|---|---|
| Si gioca a freddo, 10 Mbit/s e 40 ms, mediana di 5 | 3146 ms |
| Prima immagine | 160 ms |
| Scaricato fino al titolo | 2,97 MB (la prova ne ammette 3,5) |
| Copia senza rete | 39 file, 3,16 MB |
| Lavoro per fotogramma, verticale: corsa / tutto insieme | 8,5 / 8,1 ms |
| Lavoro per fotogramma, orizzontale: corsa / tutto insieme | 16,7 / 17,0 ms |

Il lavoro per fotogramma (`tests/frames.mjs`) è misurato senza scheda grafica: vale solo per confrontare due versioni.

## M1: prova di stile, tre effetti prima degli altri

Stella presa, polvere d'atterraggio, SPINTA di Papà. Stessi istanti, nel gioco, a misura vera.

![Tre strade](fx-m1-prova.webp)

| Riga | Strada | Giudizio |
|---|---|---|
| 1 | OpenFX così com'è: colori originali, 64 px ingranditi, pixel netti | **stona.** La polvere sembra un'esplosione, i quadrettoni sono quattro volte la grana dei personaggi |
| 2 | Colori del gioco, stessi 64 px | i colori vanno, la grana no: si vede soprattutto nella SPINTA |
| 3 | Colori del gioco, 256 px, circa un pixel per pixel, disegno morbido | **scelta.** La grana è quella dei personaggi (1,08 pixel di canvas) |

I fondali sono dipinti, ma i personaggi e le stelle sono già pixel art: per questo OpenFX può starci, se la grana coincide.
La SPINTA è ingrandita circa due volte per coprire il suo raggio: essendo luce, regge.

Scartati lungo la strada: **Ground Pound** come polvere (sembrava un anello magico; ora fa la SPINTA) e i primi
fotogrammi di **Starfall** per la stella (si vedeva una meteora).
**Pannelli e schermate di OpenFX: no.** Hanno cornici d'ottone e un carattere loro, il gioco ha pannelli piatti e Baloo 2.
