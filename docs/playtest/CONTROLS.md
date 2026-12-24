# Comandi, orizzontale e caricamento (v1.13.0 e v1.14.0)

Richiesta di Daniele: rifare i comandi, permettere il gioco in orizzontale, caricare le immagini prima di iniziare,
come in Tennis e FPSAir.

| Da dove | Cosa |
|---|---|
| FPSAir | stick a sinistra e pulsanti tondi negli angoli sopra il gioco; comandi rilasciati quando si gira il telefono; caricamento completo con Riprova |
| Tennis | gioco nei due versi, senza obbligare a girare; metà schermo come zona di tocco; barra coi byte veri; mancini |
| Diverso | lo stick nasce sotto il pollice e conta solo destra/sinistra: è un gioco di piattaforme. «Corri» e «Scendi» non sono più pulsanti |

**Verifica:** 32 controlli con dita vere e contemporanee (`tests/touch.mjs`), 169 combinazioni di formato e schermata
senza sovrapposizioni, partite intere vinte in verticale, orizzontale, tablet e tastiera, WebKit nei due versi.

Difficoltà, 500 partite per bot: bambino 100%, distratto 87%, salti a caso 92%, corre 100%, mai salto 0%.
Le aree iniziano e finiscono un po' più in dentro, così l'eroe non resta sotto i comandi; con i vecchi bordi
distratto 84% e salti a caso 94%: è la stessa difficoltà.

![Orizzontale](comandi-orizzontale.webp)
![Verticale](comandi-verticale.webp)

## Residui

- iPhone vero: fluidità a tutto schermo, gesti ai bordi di Safari in orizzontale, posto dei pollici.
- Prima del titolo ora si scaricano 2,95 MB invece di 1,06: circa 3 s a 10 Mbit/s. Supera il limite di 2 MB fissato
  per il primo fotogramma nel work order dei fondali: è la conseguenza di caricare tutto prima.
- Su iPhone la barra di Safari resta: per averlo davvero a tutto schermo si aggiunge alla schermata Home.
