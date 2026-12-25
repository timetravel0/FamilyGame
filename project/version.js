// Unica fonte della versione: badge nel gioco, package.json e build la verificano.
export const VERSION = '1.14.0';
// La build ci scrive l'impronta degli asset (vedi tools/build.mjs). In sviluppo resta vuota.
export const ASSET_TAG = '';
// Peso dei file, per la barra di caricamento. Anche questo lo scrive la build.
export const ASSET_SIZES = {};
// Versione più impronta di tutto il gioco: la stessa in pagina, codice e service worker. La scrive la build.
export const BUILD = '';
// Freno d'emergenza per la copia senza rete: con `false` la build pubblica un sw.js che si toglie da solo (README).
export const OFFLINE = true;
