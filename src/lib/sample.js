// Sample della bozza (un giro audio che si ripete sul beat) e suoni propri sui pad.
// Logica pura sui campioni (Float32Array), testata in sample.test.js. Ripresa dalla V2 (amit/src/features/bozza/layers.js).
import { detectBpm } from './analysis.js';
import { pitchShift, timeStretch } from './pitch.js';
import { scala } from './armonia.js';

export const BATTUTE_LOOP = [1, 2, 4, 8];
export const SEMITONI_MAX = 12;
const PICCO = 0.89; // volume massimo dopo la normalizzazione: sotto lo 0 dB, niente distorsione
const SPINTA_MAX = 8; // quanto si può alzare un suono piano (oltre si alza solo il rumore)
export const DURATA_COLPO = 2; // secondi massimi di un suono proprio sul pad
const PAD = ['kick', 'snare', 'clap', 'hat', 'ohat', 'perc'];

const durataBattuta = (bpm) => (4 * 60) / bpm;

/** Toglie il silenzio iniziale (molti file e registrazioni hanno un attimo di vuoto prima del suono). */
export function tagliaInizio(x, sr) {
  let picco = 0;
  for (let i = 0; i < x.length; i++) picco = Math.max(picco, Math.abs(x[i]));
  const soglia = Math.max(0.003, picco * 0.03);
  let i = 0;
  while (i < x.length && Math.abs(x[i]) < soglia) i++;
  const da = Math.max(0, i - Math.round(sr * 0.005));
  return da > sr * 0.003 ? x.subarray(da) : x;
}

/** Porta il punto più forte a PICCO (alza i suoni piani, al massimo ×8; abbassa quelli troppo forti). */
export function normalizza(x) {
  let picco = 0;
  for (let i = 0; i < x.length; i++) picco = Math.max(picco, Math.abs(x[i]));
  if (picco < 1e-6) return x;
  const g = Math.min(SPINTA_MAX, PICCO / picco);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * g;
  return y;
}

const vicina = (b) => BATTUTE_LOOP.reduce((a, c) => (Math.abs(Math.log2(c / b)) < Math.abs(Math.log2(a / b)) ? c : a));

/**
 * Quante battute è lungo un loop (1, 2, 4 o 8) e a che BPM era.
 * Uso il BPM del file se si riconosce (provando anche metà e doppio), altrimenti quello della bozza.
 */
export function battuteDelLoop(x, sr, bpmBozza, trovaBpm = detectBpm) {
  const durata = x.length / sr;
  let bpmOrigine = null;
  if (durata >= 3) {
    const r = trovaBpm(x, sr);
    if (r?.bpm) {
      // tra BPM, metà e doppio: quelli che danno un numero di battute tondo; di questi, il più vicino alla bozza
      // (così il loop si stira il meno possibile)
      const buoni = [r.bpm, r.bpm / 2, r.bpm * 2].filter((x) => {
        const battute = (durata * x) / 240;
        return Math.abs(Math.log2(vicina(battute) / battute)) < 0.12;
      });
      const dist = (x) => Math.abs(Math.log2(x / bpmBozza));
      if (buoni.length) bpmOrigine = Math.round(buoni.reduce((m, x) => (dist(x) < dist(m) ? x : m)));
    }
  }
  return { battute: vicina((durata * (bpmOrigine || bpmBozza)) / 240), bpmOrigine };
}

/** Micro-dissolvenze all'inizio e alla fine: niente "clic" quando il loop riparte. */
function sfuma(y, sr) {
  const f = Math.min(Math.round(sr * 0.004), y.length >> 2);
  for (let i = 0; i < f; i++) {
    y[i] *= i / f;
    y[y.length - 1 - i] *= i / f;
  }
  return y;
}

/**
 * Mette il loop a tempo: lungo esattamente `battute` battute al BPM della bozza, spostato di `semitoni`.
 * stira e intona si possono cambiare nelle prove (sono lenti).
 */
export function adattaLoop(x, sr, { bpm, battute, semitoni = 0 }, { stira = timeStretch, intona = pitchShift } = {}) {
  const lunghezza = Math.round(battute * durataBattuta(bpm) * sr);
  const fattore = lunghezza / x.length;
  let y = Math.abs(fattore - 1) > 0.004 ? stira(x, sr, fattore) : x;
  if (semitoni) y = intona(y, sr, semitoni);
  const out = new Float32Array(lunghezza);
  out.set(y.subarray(0, Math.min(lunghezza, y.length)));
  return sfuma(out, sr);
}

/**
 * Dalla registrazione col microfono al giro: prende esattamente `battute` battute a partire da `inizio` (secondi
 * nella registrazione dove cade la battuta 1, già col ritardo del telefono).
 */
export function tagliaRegistrazione(x, sr, { inizio, bpm, battute }) {
  const da = Math.max(0, Math.round(inizio * sr));
  const n = Math.round(battute * durataBattuta(bpm) * sr);
  const out = new Float32Array(n);
  out.set(x.subarray(da, Math.min(x.length, da + n)));
  return sfuma(out, sr);
}

/** Un suono proprio per un pad: senza silenzio prima, al massimo 2 secondi, volume pieno, coda sfumata. */
export function colpoProprio(x, sr) {
  const t = tagliaInizio(x, sr);
  const n = Math.min(t.length, Math.round(DURATA_COLPO * sr));
  const y = normalizza(t.subarray(0, n));
  const out = y === t ? new Float32Array(y.subarray(0, n)) : y;
  const f = Math.min(Math.round(sr * 0.03), n >> 1);
  for (let i = 0; i < f; i++) out[n - 1 - i] *= i / f;
  return out;
}

/** Semitoni del sample quando la bozza cambia tonalità: segue la radice per la via più corta (−6…+6). */
export function seguiTonalita(semitoni, vecchia, nuova) {
  let d = (scala(nuova).radice - scala(vecchia).radice + 12) % 12;
  if (d > 6) d -= 12;
  // a metà strada (6 semitoni, su o giù è uguale) si sceglie il verso che riporta verso il tono originale
  if (Math.abs(d) === 6) d = semitoni + 6 <= -(semitoni - 6) ? 6 : -6;
  return limitaSemitoni(semitoni + d);
}

const limitaSemitoni = (n) => {
  let s = Math.round(Number(n) || 0);
  while (s > SEMITONI_MAX) s -= 12;
  while (s < -SEMITONI_MAX) s += 12;
  return s;
};

/** Ripara il sample letto dal database o da un backup (null se non c'è). */
export function normalizzaSample(s) {
  if (!s || typeof s !== 'object' || s.audioId == null) return null;
  return {
    audioId: s.audioId,
    nome: typeof s.nome === 'string' ? s.nome.slice(0, 40) : 'Sample',
    battute: BATTUTE_LOOP.includes(s.battute) ? s.battute : 4,
    semitoni: limitaSemitoni(s.semitoni),
    bpmOrigine: Number(s.bpmOrigine) > 0 ? Math.round(Number(s.bpmOrigine)) : null,
  };
}

/** Ripara i suoni propri dei pad: { kick: { audioId, nome }, ... } solo per i pad che esistono. */
export function normalizzaSuoniPad(p) {
  const out = {};
  if (!p || typeof p !== 'object') return out;
  for (const id of PAD) {
    const s = p[id];
    if (s && typeof s === 'object' && s.audioId != null) out[id] = { audioId: s.audioId, nome: typeof s.nome === 'string' ? s.nome.slice(0, 40) : '' };
  }
  return out;
}

/** Tutti gli audio usati da una bozza (sample e pad): per il backup e per non cancellarli. */
export function audioDellaBozza(b) {
  const ids = [];
  if (b?.sample?.audioId != null) ids.push(b.sample.audioId);
  for (const s of Object.values(b?.suoniPad || {})) if (s?.audioId != null) ids.push(s.audioId);
  return ids;
}

/** Con un nuovo id per ogni audio (dopo il ripristino di un backup); quelli che mancano si tolgono. */
export function rimappaAudio(b, mappa) {
  const nuovo = (id) => (mappa.has(id) ? mappa.get(id) : null);
  const sample = b.sample && nuovo(b.sample.audioId) != null ? { ...b.sample, audioId: nuovo(b.sample.audioId) } : null;
  const suoniPad = {};
  for (const [k, s] of Object.entries(b.suoniPad || {})) if (nuovo(s.audioId) != null) suoniPad[k] = { ...s, audioId: nuovo(s.audioId) };
  return { ...b, sample, suoniPad };
}

/** Nome leggibile da un nome di file ("Loop Chitarra 90bpm.wav" → "Loop Chitarra 90bpm"). */
export const nomeDaFile = (f) => (f || '').replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 40) || 'Sample';
