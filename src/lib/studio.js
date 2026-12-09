// Logica pura dello Studio: il testo che scorre sul beat, i nomi dei file, le tracce.
import { etichettaSezione } from './testo.js';

/** Le righe da cantare (senza righe vuote ed etichette), ognuna con la sezione in cui sta. */
export function righeDaCantare(testo = '') {
  const out = [];
  let sezione = '';
  for (const r of testo.split('\n')) {
    const t = r.trim();
    if (!t) continue;
    const s = etichettaSezione(t);
    if (s) {
      sezione = t.replace(/^\[|\]$|:$/g, '').trim();
      continue;
    }
    out.push({ testo: t, sezione });
  }
  return out;
}

/** Durata di una battuta (4 battiti) in secondi. */
export const durataBattuta = (bpm) => (4 * 60) / (bpm > 0 ? bpm : 100);

/** Quale riga accendere al secondo `pos` del beat: una barra = una battuta, dall'attacco in poi. */
export function rigaAlTempo(pos, { bpm, attacco = 0, righe }) {
  if (!righe || pos < attacco) return -1;
  return Math.min(righe - 1, Math.floor((pos - attacco) / durataBattuta(bpm) + 1e-9));
}

const due = (n) => String(n).padStart(2, '0');

/** Nome del file del provino: "Titolo - provino 2026-12-09.wav". */
export function nomeProvino(titolo, data = new Date()) {
  const giorno = `${data.getFullYear()}-${due(data.getMonth() + 1)}-${due(data.getDate())}`;
  const base = (titolo || '').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return base ? `${base} - provino ${giorno}.wav` : `Provino ${giorno}.wav`;
}

/** Quante take per ruolo: main (Voce), double (Doppia), adlib. */
export function contaTracce(take = []) {
  const c = { main: 0, double: 0, adlib: 0 };
  for (const t of take) c[t.ruolo in c ? t.ruolo : 'main']++;
  return c;
}

// ---- Display del registratore ----
const MIN_DB = -48;

/** Quante tacche accendere per un picco 0–1 (scala in dB da -48 a 0). */
export function segmentiAccesi(picco, n = 24) {
  if (!(picco > 0)) return 0;
  const db = 20 * Math.log10(Math.min(1, picco));
  if (db <= MIN_DB) return 0;
  return Math.min(n, Math.round(((db - MIN_DB) / -MIN_DB) * n));
}

/** In quale tacca cade un valore in dB (per il segno a -12). */
export const posizioneTacca = (db, n = 24) => Math.round(((db - MIN_DB) / -MIN_DB) * n);

/** "00:42.3" */
export function contatore(s) {
  const x = Math.max(0, s || 0);
  const decimi = Math.floor(x * 10 + 1e-6);
  const m = Math.floor(decimi / 600);
  const sec = Math.floor((decimi % 600) / 10);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${decimi % 10}`;
}

/** Numero di ogni take in ordine di registrazione: id → "01", "02"… */
export function numeroTake(take = []) {
  const ordinate = [...take].sort((a, b) => a.creata - b.creata);
  return new Map(ordinate.map((t, i) => [t.id, String(i + 1).padStart(2, '0')]));
}

// ---- Testo → sezioni per lo Studio (struttura del beat) ----
const TIPO_SEZIONE = [
  ['ritornello', /^(ritornello|rit|hook|chorus|pre-?ritornello|prerit)$/],
  ['intro', /^intro$/],
  ['outro', /^outro$/],
  ['bridge', /^(bridge|ponte|special)$/],
  ['strofa', /^(strofa|verse|verso)$/],
];
function tipoEtichetta(riga) {
  const t = (riga || '')
    .trim()
    .toLowerCase()
    .replace(/^\[(.*)\]$/, '$1')
    .replace(/:$/, '')
    .replace(/\s+\d{1,2}$/, '')
    .trim();
  if (!t || t.length > 20) return null;
  for (const [tipo, re] of TIPO_SEZIONE) if (re.test(t)) return tipo;
  return null;
}

/**
 * Ogni blocco (righe separate da una riga vuota) è una sezione. La prima riga può essere l'etichetta
 * ("Ritornello", "[Hook]", "Strofa 2"); senza etichetta è una strofa.
 * L'id è tipo + numero ("strofa-2"): così le partenze segnate restano attaccate alla sezione giusta.
 */
export function sezioniDaTesto(testo) {
  const out = [];
  const conta = {};
  for (const blocco of String(testo || '').split(/\n\s*\n/)) {
    const righe = blocco.split('\n').map((r) => r.trimEnd()).filter((r) => r.trim());
    if (!righe.length) continue;
    const tipoTesta = tipoEtichetta(righe[0]);
    const corpo = tipoTesta ? righe.slice(1) : righe;
    if (!corpo.length) continue;
    const type = tipoTesta || 'strofa';
    conta[type] = (conta[type] || 0) + 1;
    out.push({ id: `${type}-${conta[type]}`, type, text: corpo.join('\n') });
  }
  return out;
}

// ---- Take: nomi del database (italiano) ↔ nomi del motore della V2 ----
export function daTake(t) {
  return { ...t, role: t.ruolo || 'main', duration: t.durata, included: t.inclusa !== 0, mode: t.modo || 'headphones', createdAt: t.creata };
}
const VERSO = { role: 'ruolo', duration: 'durata', mode: 'modo', createdAt: 'creata' };
export function versoTake(cambi) {
  const out = {};
  for (const [k, v] of Object.entries(cambi)) {
    if (k === 'included') out.inclusa = v ? 1 : 0;
    else out[VERSO[k] || k] = v;
  }
  return out;
}

// ---- Tracce dello Studio: quante ne vuoi, coi nomi che vuoi ----
const NOMI_VECCHI = { main: 'Voce', double: 'Doppia', adlib: 'Adlib' };

/** Le tracce del pezzo. Se non sono mai state create, si ricavano dalle take (pezzi registrati prima). */
export function canaliDi(studio = {}, takes = []) {
  const lista = Array.isArray(studio.canali) && studio.canali.length ? [...studio.canali] : [];
  if (!lista.length) {
    for (const r of ['main', 'double', 'adlib']) if (takes.some((t) => (t.role || 'main') === r)) lista.push({ id: r, nome: NOMI_VECCHI[r] });
    if (!lista.length) lista.push({ id: 'main', nome: 'Traccia 1' });
  }
  // nessuna take resta orfana: se la sua traccia manca, ricompare
  for (const t of takes) {
    const r = t.role || 'main';
    if (!lista.some((c) => c.id === r)) lista.push({ id: r, nome: NOMI_VECCHI[r] || 'Traccia' });
  }
  return lista;
}

export function nuovoCanale(canali, adesso = Date.now()) {
  return { id: `c${adesso}`, nome: `Traccia ${canali.length + 1}` };
}
