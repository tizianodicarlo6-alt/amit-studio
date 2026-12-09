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
