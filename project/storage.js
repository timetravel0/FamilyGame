// Dove vivono le modifiche fatte con l'editor: su questo dispositivo, oppure sul server
// di sviluppo quando c'è davvero. Il gioco e l'editor passano entrambi da qui.
import { HAS_SERVER } from './runtime.js';

const KEYS = { terrain: 'familygame-terrain', sprites: 'familygame-sprites' };
export const FILE_FORMAT = 'famiglia-in-avventura';

export const storageMode = HAS_SERVER ? 'server' : 'device';

function readLocal(kind) {
  try {
    return JSON.parse(window.localStorage.getItem(KEYS[kind]));
  } catch {
    return null; // assente, illeggibile o memoria del browser non disponibile
  }
}

export async function load(kind) {
  if (HAS_SERVER) {
    try {
      const response = await fetch(`/api/${kind}`, { cache: 'no-store' });
      const data = response.ok ? await response.json() : null;
      if (data) return data;
    } catch { /* server spento: resta la copia locale */ }
  }
  return readLocal(kind);
}

// Restituisce dove si è riusciti a salvare. Non finge mai di aver salvato.
export async function save(kind, data) {
  const json = JSON.stringify(data);
  const result = { device: false, server: false, full: false };
  try {
    window.localStorage.setItem(KEYS[kind], json);
    result.device = true;
  } catch (error) {
    result.full = error?.name === 'QuotaExceededError';
  }
  if (HAS_SERVER) {
    try {
      const response = await fetch(`/api/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json });
      result.server = response.ok;
    } catch { /* resta la copia locale */ }
  }
  return result;
}

export async function clear(kind) {
  try { window.localStorage.removeItem(KEYS[kind]); } catch { /* niente da cancellare */ }
  if (HAS_SERVER) await fetch(`/api/${kind}`, { method: 'DELETE' }).catch(() => null);
}
