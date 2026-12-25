// Il gioco come app: copia per giocare senza rete, aggiornamenti solo a menu, invito ad aggiungerlo alla schermata Home.
import { BUILD, OFFLINE } from './version.js';

const SEEN = 'familygame-invito';

export const pwa = {
  newer: false,  // c'è una versione nuova già pronta sul telefono
  invite: null   // null, 'ios' (si spiega a parole) o 'button' (lo fa il browser)
};

let prompt = null;
const standalone = () => navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const seen = () => { try { return Boolean(window.localStorage.getItem(SEEN)); } catch { return true; } };

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();   // niente avvisi del browser in mezzo a una partita: se ne parla solo nel titolo
  prompt = event;
  offerInstall();
});

// Per i genitori, una volta sola, e mai dentro l'app già installata.
export function offerInstall() {
  if (seen() || standalone()) return;
  if (prompt) pwa.invite = 'button';
  else if (navigator.standalone === false) pwa.invite = 'ios';   // questa proprietà esiste solo su iPhone e iPad
}

// Si è usciti dal titolo o si è toccato il pulsante: l'invito è stato visto e non torna.
export function inviteSeen() {
  if (!pwa.invite) return;
  pwa.invite = null;
  try { window.localStorage.setItem(SEEN, '1'); } catch { /* memoria del browser non disponibile */ }
}

export function install() {
  prompt?.prompt();
  prompt = null;
  inviteSeen();
}

let registration = null;
let atMenu = () => false;
let tapped = false;

// Chi è questo service worker? Se non risponde non è della nostra versione.
const buildOf = (worker) => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (event) => resolve(event.data);
  setTimeout(resolve, 3000);
  worker.postMessage('build', [port2]);
});

async function look() {
  const { waiting } = registration;
  if (!waiting) return;
  if (await buildOf(waiting) === BUILD) waiting.postMessage('attiva');   // la pagina è già quella nuova: manca solo la copia
  else pwa.newer = true;
}

// Si chiama a gioco già pronto: la copia per giocare senza rete non ruba banda al caricamento.
// In sviluppo BUILD è vuoto e non si tiene niente.
export async function startOffline(menu) {
  if (!BUILD || !navigator.serviceWorker) return;
  atMenu = menu;
  try {
    if (!OFFLINE) { await forget(); return; }
    navigator.serviceWorker.addEventListener('controllerchange', async () => {
      if (tapped) reload();
      else if (await buildOf(navigator.serviceWorker.controller) !== BUILD) pwa.newer = true;   // aggiornato da un'altra scheda
    });
    registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    if (!registration) return;
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed') look(); });
    });
    look();
    registration.active?.postMessage('controlla');
    // L'app resta aperta per giorni: si guarda se c'è una versione nuova ogni volta che torna davanti
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  } catch { /* navigazione privata o rete assente: si gioca lo stesso */ }
}

export function checkUpdate() {
  registration?.update().catch(() => {});
}

// Solo dal pulsante nel menu. Se nel frattempo è cominciata una partita non succede niente, e l'avviso torna dopo.
export function updateNow() {
  tapped = true;
  if (!registration?.waiting) { reload(); return; }
  registration.waiting.postMessage('attiva');
  setTimeout(() => { if (tapped) reload(); }, 3000);
}

function reload() {
  tapped = false;
  if (atMenu()) window.location.reload();
}

async function forget() {
  for (const one of await navigator.serviceWorker.getRegistrations()) await one.unregister();
  for (const key of await window.caches.keys()) if (key.startsWith('famiglia-')) await window.caches.delete(key);
}
