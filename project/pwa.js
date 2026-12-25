// Il gioco come app: invito ad aggiungerlo alla schermata Home.
const SEEN = 'familygame-invito';

export const pwa = {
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
