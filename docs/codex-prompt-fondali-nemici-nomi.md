# Prompt Codex Astra 6.3 — FamilyGame: fondali senza falsi raccolti, nemici rifatti, nessun nome riconducibile

Lavora sul repository `timetravel0/FamilyGame`, su `master`. Leggi prima `README.md`,
`docs/playtest/BACKGROUNDS.md`, `docs/playtest/EFFECTS.md`, `art/README.md`,
`tools/scenes/README.md` e `docs/references.md`. Esegui in autonomia fino al gate finale:
commit puliti su `master` (mai `[skip ci]`: il deploy Cloudflare lo onora e salta la
pubblicazione), un rapporto italiano per milestone, residuali nominati, nessuna domanda
intermedia salvo un blocco vero (account, spesa, cancellazione, cambio di visibilità:
nessuno dei quattro è autorizzato da questo prompt).

## Perché: tre difetti nominati dal proprietario, 27 dicembre 2026

Parole sue, su v1.16.0 (`1fb52b8`, master al momento di scrivere; riverifica tu, R01):
«i fondali contengono stelline e monete finte e gli sprite dei nemici sono fatti
malissimo. Per ultimo non voglio nomi riconducibili a noi».

Sono tre residuali già noti e mai chiusi, non lavoro nuovo da inventare:

1. **Falsi raccolti dipinti nei fondali.** `BACKGROUNDS.md` residuo 4: «Monete, cuore e
   una stella dipinti nei fondali non si raccolgono». Inventario verificato sulle scene
   servite il 27 dicembre: area **1-2** quattro monete e una stella; **1-3** quattro
   monete e un cuore; **2-2** quattro monete; **2-3** sei monete. Un bambino ci salta
   dentro e non succede niente: è una promessa rotta, il difetto peggiore in un gioco
   per bambini. Le uniche cose raccoglibili devono essere le dieci stelle vere per
   livello, disegnate dal gioco.
2. **Sprite dei nemici fatti malissimo.** Misurato, non impressione: i fotogrammi
   `idle` dei tre nemici includono il cartello col nome del tipo
   (`uomini_in_giacca/idle` 257×215, `ragazzini_bulli/idle` 272×215,
   `banditi/idle` 265×194 in `project/assets/sprites/atlas.json`), mentre i fotogrammi
   di camminata sono larghi 96–162 px. Risultato in gioco: da fermo il nemico è largo
   il doppio, col cartello attaccato, a volte allo specchio (`BACKGROUNDS.md` residuo
   5, `EFFECTS.md` residuo 6); quando parte, cambia taglia di colpo. In più: le tre
   facce sono quasi la stessa faccia, le pose di attacco sono i fotogrammi di salto
   riciclati (`getSpriteFrame` in `project/main.js`), un nemico impugna una mazza e
   uno porta un teschio sulla felpa — tono sbagliato per il pubblico del gioco.
3. **Nomi riconducibili alla famiglia.** Gli eroi devono chiamarsi solo **Papà, Mamma,
   Bimbo, Teen** ovunque si veda o si legga qualcosa: oggi le `label` di `kid` e
   `teen` in `project/assets/config.json` sono soprannomi di famiglia e sono quelle
   che il gioco disegna nelle schede eroe e all'avvio (`EFFECTS.md` residuo 2); gli
   stessi soprannomi stanno in `project/terrain-editor.js`, `README.md`,
   `SOLUTION.md`, `tests/touch.mjs` e nei commenti di `tools/optimize-art.mjs`; un
   commento in `project/sw.js` (file servito) nomina il proprietario per nome.
   Questo prompt non li ripete apposta: li trovi cercando dove `label` non coincide
   col `name` generico e leggendo i file elencati.

## Regole che non si negoziano

- **Niente meccaniche nuove, niente difficoltà cambiata.** Fisica, salti, velocità,
  tempi di attacco (`attackWindup`, `attackImpactAt`, cooldown in `ENEMY_TYPES`),
  hitbox, stomp, vite, stelle (dieci per livello, stesse posizioni salvo il caso al
  punto M2) restano quelli di v1.16.0. I bot di `tests/bots.mjs` devono dare gli
  stessi esiti entro il rumore già documentato; se cambiano, è una regressione tua,
  non un miglioramento.
- **Originali intatti e recuperabili.** `art/level.png`, `art/level2.png` e i vecchi
  fotogrammi nemici non si cancellano: i vecchi sprite si spostano in
  `art/character-sprites/_vecchi-nemici-v1.16/` con un README di una riga sul perché
  sono stati sostituiti. Niente è «fatto» se la versione precedente non si può
  ripristinare.
- **Provenienza dichiarata per ogni pixel nuovo.** Come per OpenFX
  (`docs/references.md`): strumento/modello, data, impostazioni, cosa è stato
  generato e cosa ritoccato a mano. Nessun personaggio, asset o stile riconoscibile
  di terzi; nessun asset esterno senza licenza verificata e registrata. Se generi
  immagini, dichiara che il dettaglio è inventato dal modello, non dipinto a mano.
- **Budget peso invariato:** titolo + livello 1 sotto 2 MB, sito intero sotto 5 MB,
  nessun file sopra 500 KB (limiti già in `BACKGROUNDS.md` M5). Misura prima e dopo
  con `node tests/load.mjs dist`.
- **Italiano nel gioco e nei rapporti.** Versione nuova **v1.17.0**: badge in gioco,
  `package.json`, `project/version.js` coerenti, come già fa la build.
- **Chromium non è un iPhone.** Puoi dichiarare verificato solo ciò che hai giocato
  tu; il giudizio finale è del proprietario sul suo iPhone col badge v1.17.0.
  Merge ≠ live: dopo il push verifica il badge servito, o dichiara che non hai
  potuto verificarlo.

## M0 — Baseline giocata e inventario (gate: numeri, non impressioni)

1. Gioca v1.16.0 da `dist/` in verticale 390×844 e in orizzontale: titolo, selezione
   eroe, entrambi i livelli fino alla vittoria. Fotografa le 7 aree con
   `node tests/screens.mjs dist <cartella> telefono punti` e, in più, un nemico di
   ogni tipo da fermo, in camminata, in attacco e stordito, nei due versi.
2. Inventario scritto dei falsi raccolti: per ogni area, quanti e dove (coordinate
   nel disegno), inclusi eventuali cuori/stelline che l'elenco qui sopra ha mancato.
   Controlla anche cieli `sky-*`, logo e titolo: la stella sulla bandiera di fine
   area 1-3 è attaccata alla bandiera e può restare solo se a misura di telefono
   non si confonde con una stella raccoglibile; dichiara la decisione con una foto.
3. Misura i nemici: altezza in pixel di canvas a riposo e in camminata per tipo,
   scarto percentuale tra fotogrammi, confronto con l'altezza di Papà.
4. Censimento nomi: cerca in tutto l'albero (esclusi `.git`, `node_modules`,
   `dist/`) soprannomi e nomi propri di famiglia e del proprietario; elenca file e
   riga, distinguendo ciò che viene **servito/visto** (gioco, editor, titolo, meta,
   manifest, config, commenti nei file serviti) da ciò che sta solo in documenti
   storici `docs/`. I documenti storici non si riscrivono in questo pass, ma
   l'elenco completo va nel rapporto: decide il proprietario se ripulirli.

Gate M0: rapporto con inventario, misure e foto prima. Senza, non si tocca un pixel.

## M1 — Pilota nemico: un tipo rifatto e provato in gioco

Rifai **solo i Banditi** come pilota, nello stile della famiglia (pixel art con
contorno scuro, stessa grana e palette calda dei `family.webp`, proporzioni da
cartone animato per bambini):

- Silhouette leggibile a ~60 px di altezza su telefono, distinta dagli altri due
  tipi per forma e colore, non solo per i vestiti. Espressione dispettosa, non
  minacciosa: niente armi, niente teschi, niente occhiali da sole identici per tutti.
- Fotogrammi completi e coerenti: `idle` (2 fotogrammi di respiro), camminata
  (almeno 4, piedi alternati, passo coerente con la velocità in gioco, niente
  scivolamento), attacco con **carica leggibile** (posa di windup distinta, impatto
  sul fotogramma che coincide con `attackImpactAt`), stordito e sconfitto se il
  motore li distingue o può distinguerli senza cambiare le meccaniche.
- Tela e ancora identiche per tutti i fotogrammi del tipo: linea dei piedi fissa,
  altezza del personaggio costante entro il 2% tra idle/camminata/attacco, nessun
  testo o cartello in nessun fotogramma, alpha pulita senza alone bianco o frangia
  di colore, verso sinistro speculare del destro (o asimmetria dichiarata e
  corretta nei due versi).
- Altezza in gioco: adulto confrontabile con Papà; la scala in `ENEMY_TYPES` si
  ricalibra sulla misura, non a occhio.

Gate M1: foto in gioco del pilota nei due versi (fermo, cammina, carica, colpisce,
stordito) accanto a un eroe, più una striscia di tutti i fotogrammi a grandezza
vera e ingrandita 4×. Giudica tu stesso contro questa rubric e scrivi il punteggio:
leggibilità silhouette, coerenza taglia/ancora, camminata senza scivolamento,
carica d'attacco leggibile, tono adatto a un bambino, stile coerente con la
famiglia. Se una voce è sotto la sufficienza, rifai il pilota: non si passa al
batch con un pilota debole (è la regola già usata per OpenFX).

## M2 — Fondali senza falsi raccolti

1. Togli monete, cuore e stella dipinti **nella pipeline riproducibile**, non
   ritoccando a mano i WebP serviti: modifica `tools/scenes/compose.py` (o aggiungi
   un passo documentato in `tools/scenes/README.md`) in modo che le zone siano
   ricostruite dai pixel originali circostanti — cielo, collina, siepe, muro —
   prima dell'upscale Real-ESRGAN, poi rigenera scene e asset con `npm run art`.
   Gli originali `art/level*.png` restano intatti; la provenienza delle zone
   ricostruite va in `art/README.md`, come già fatto per gradini e cime degli alberi.
2. Niente sbavature, macchie o ripetizioni evidenti a ingrandimento 100%: ritagli
   prima/dopo di ogni zona corretta, a grandezza vera, nel rapporto.
3. Terreno calpestabile, quote dei piedi, buca, gradini e transizioni non si
   muovono: rifai le foto `tests/screens.mjs` negli stessi punti di M0 e confronta.
   Le stelle vere restano dove sono; se una stella vera stava sopra una moneta
   dipinta e ora galleggia senza senso visivo, puoi spostarla di poco dichiarandolo
   e riverificando che resti raggiungibile (bot + partita giocata).
4. Editor coerente: l'editor mostra le scene nuove e i salvataggi esistenti
   continuano a caricarsi.

Gate M2: zero forme raccoglibili dipinte nelle 7 aree (foto area per area + ritagli
delle zone), piedi sul disegno come a M0, peso dentro i limiti.

## M3 — Batch nemici: gli altri due tipi

Con la stessa ricetta del pilota approvato a M1, rifai **Uomini in Giacca** e
**Ragazzini Bulli**: i primi adulti, composti e un po' ridicoli nella loro
serietà; i secondi più bassi degli adulti, dispettosi ma non cattivi, senza
teschio sulla felpa. Stesse regole di tela, ancora, altezza costante, attacco con
carica leggibile e tempi invariati. Rigenera atlante e foglio con `npm run art`;
aggiorna `tools/optimize-art.mjs` solo se serve (numero fotogrammi) e dichiara
ogni cambiamento di formato. I vecchi fotogrammi vanno in
`art/character-sprites/_vecchi-nemici-v1.16/` (vedi regole sopra).

Gate M3: striscia fotogrammi dei tre tipi, foto in gioco di ogni tipo nei due
versi e in ogni stato, misure di altezza/ancora entro i limiti di M1, rubric
compilata per tutti e tre.

## M4 — Nessun nome riconducibile

1. `label` di `kid` e `teen` in `project/assets/config.json` diventano **BIMBO** e
   **TEEN**, coerenti coi `name`. Stessa sostituzione in
   `project/terrain-editor.js`, `README.md`, `SOLUTION.md`, `tests/touch.mjs` e
   commenti di `tools/optimize-art.mjs`.
2. Il commento in `project/sw.js` che nomina il proprietario diventa neutro
   («strumento interno»).
3. Sweep finale su tutto ciò che viene servito o visto: gioco, editor, titolo,
   meta description, manifest, config, alt text, README. Cerca soprannomi, nomi
   propri di famiglia e del proprietario, nomi di luoghi reali: **zero occorrenze**
   è il gate, con il comando di ricerca e il suo esito incollati nel rapporto.
   Controlla anche il testo dipinto negli sprite eroe e nei cartelli dei fondali:
   deve restare generico e leggibile, niente nomi.
4. I documenti storici in `docs/` restano com'erano in questo pass; l'elenco delle
   occorrenze residue lì dentro va nel rapporto come residuale per il proprietario.

## M5 — Gate finale giocato

1. `npm run test:all` verde; `node tests/played.mjs` gioca i due livelli nei due
   versi con tutti gli eroi; bot entro il rumore documentato; errori console zero.
2. Partita intera giocata da te in verticale e orizzontale fino alla vittoria,
   incontrando ogni tipo di nemico: ti carica in modo leggibile, lo stomp funziona,
   lo stordimento si vede, nessun cambio di taglia tra fermo e camminata, nessun
   cartello, nessun falso raccolto in nessuna area.
3. Foto prima/dopo dagli stessi punti di M0 (7 aree + tre nemici), peso misurato,
   badge **v1.17.0** in gioco. Push su `master` con commit puliti; poi verifica il
   badge servito dal sito live, o dichiara esplicitamente che la verifica live non
   è riuscita e perché. Non dichiarare «live» da un merge.
4. Rapporto finale in `docs/playtest/` (nuovo capitolo, stesso formato degli altri):
   cosa è cambiato, misure, rubric, provenienza, residuali nominati con punteggio,
   elenco occorrenze nomi residue nei documenti storici, e checklist iPhone di
   2 minuti per il proprietario (badge, un'area con le monete tolte, un nemico di
   ogni tipo da fermo e in attacco, scheda eroe coi nomi generici).

## Definizione di done

Implementato, testato, giocato da te dall'inizio alla fine nei due versi, badge
v1.17.0 verificato sul servito o non-verifica dichiarata, residuali scritti,
vecchi asset recuperabili, provenienza registrata. Non è done finché il
proprietario non lo giudica sul suo iPhone: il tuo rapporto deve dirlo in chiaro,
con la checklist pronta. Se un gate fallisce due volte di fila (pilota nemico
illeggibile, zone dei fondali sbavate), fermati, lascia il lavoro su un branch
nominato, e riporta il blocco con le foto: meglio un residuale onesto che un
batch mediocre su master.
