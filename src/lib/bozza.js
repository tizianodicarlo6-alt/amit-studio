// Bozza di beat: pad e griglia da 16 passi (una battuta). Logica pura, testata in bozza.test.js.
// Una bozza nel database: { titolo, bpm, swing (0-60 %), passi: { kick: [16 valori], ... }, creata, modificata }.
// Valore di un passo: 0 spento, 1 colpo, 2-4 rullo (più colpi dentro lo stesso passo).
// Tonalità, accordi e 808: src/lib/armonia.js (campi tonalita, accordi, basso).
// Groove pronti e suoni ripresi dalla V2 (amit/src/features/bozza/music.js e synth.js).
import { normalizzaArmonia, armoniaVuota } from './armonia.js';
import { normalizzaStruttura } from './struttura.js';
import { normalizzaSample, normalizzaSuoniPad } from './sample.js';

export const PASSI = 16;

export const SUONI = [
  { id: 'kick', nome: 'Cassa' },
  { id: 'snare', nome: 'Rullante' },
  { id: 'clap', nome: 'Clap' },
  { id: 'hat', nome: 'Hi-hat' },
  { id: 'ohat', nome: 'Open hat' },
  { id: 'perc', nome: 'Perc' },
];

export const BPM_MIN = 50;
export const BPM_MAX = 200;
export const SWING_MAX = 60;

const vuoti = () => Object.fromEntries(SUONI.map((s) => [s.id, Array(PASSI).fill(0)]));
const limita = (n, min, max, base) => (Number.isFinite(Number(n)) ? Math.min(max, Math.max(min, Math.round(Number(n)))) : base);

export function nuovaBozza(adesso = Date.now()) {
  return { titolo: '', bpm: 140, swing: 0, passi: vuoti(), ...normalizzaArmonia({}), struttura: [], sample: null, suoniPad: {}, creata: adesso, modificata: adesso };
}

/** Completa e ripara una bozza (campi mancanti, numeri fuori misura). */
export function normalizzaBozza(b = {}) {
  const base = nuovaBozza(b.creata ?? Date.now());
  const passi = {};
  for (const s of SUONI) {
    const riga = Array.isArray(b.passi?.[s.id]) ? b.passi[s.id] : [];
    passi[s.id] = Array.from({ length: PASSI }, (_, i) => limita(riga[i], 0, 4, 0));
  }
  return {
    ...b,
    titolo: typeof b.titolo === 'string' ? b.titolo : '',
    bpm: limita(b.bpm, BPM_MIN, BPM_MAX, base.bpm),
    swing: limita(b.swing, 0, SWING_MAX, 0),
    passi,
    ...normalizzaArmonia(b),
    struttura: normalizzaStruttura(b.struttura),
    sample: normalizzaSample(b.sample),
    suoniPad: normalizzaSuoniPad(b.suoniPad),
    creata: b.creata ?? base.creata,
    modificata: b.modificata ?? base.creata,
  };
}

export const vuota = (b) => SUONI.every((s) => b.passi[s.id].every((v) => !v)) && armoniaVuota(normalizzaArmonia(b)) && !b.sample && !Object.keys(b.suoniPad || {}).length;

/** Tocco sulla griglia: acceso → spento, spento → acceso. */
export function cambiaPasso(passi, id, i) {
  return { ...passi, [id]: passi[id].map((v, k) => (k === i ? (v ? 0 : 1) : v)) };
}

/** Colpo registrato dai pad: accende il passo, non spegne mai niente. */
export function mettiColpo(passi, id, i) {
  if (passi[id][i]) return passi;
  return { ...passi, [id]: passi[id].map((v, k) => (k === i ? 1 : v)) };
}

export const durataPasso = (bpm) => 60 / bpm / 4;
export const durataLoop = (bpm) => PASSI * durataPasso(bpm);

/** Secondo dall'inizio del loop in cui suona il passo i (lo swing ritarda i passi dispari). */
export function tempoPasso(i, bpm, swing) {
  const d = durataPasso(bpm);
  return i * d + (i % 2 === 1 ? (swing / 100) * d * 0.5 : 0);
}

/** Passo più vicino a un istante t (secondi dall'inizio del primo giro), tenendo conto dello swing e del giro. */
export function passoDaTempo(t, bpm, swing) {
  const loop = durataLoop(bpm);
  const pos = ((t % loop) + loop) % loop;
  let migliore = 0;
  let distanza = Infinity;
  for (let i = 0; i <= PASSI; i++) {
    const d = Math.abs(pos - (i === PASSI ? loop : tempoPasso(i, bpm, swing)));
    if (d < distanza) {
      distanza = d;
      migliore = i % PASSI;
    }
  }
  return migliore;
}

/** Istanti (dall'inizio del loop) dei colpi di un passo: un rullo da n divide il passo in n colpi. */
export function colpiDelPasso(valore, i, bpm, swing) {
  if (!valore) return [];
  const t = tempoPasso(i, bpm, swing);
  const d = durataPasso(bpm);
  return Array.from({ length: valore }, (_, k) => t + (k * d) / valore);
}

// ---------- Groove pronti (dalla V2) ----------
const R = (str) => [...str.replace(/\s/g, '')].map((c) => (c === 'x' ? 1 : c === '.' ? 0 : Number(c)));
export const GROOVE = {
  trap: {
    nome: 'Trap',
    bpm: 140,
    swing: 0,
    passi: {
      kick: R('x... .... ..x. ....'),
      snare: R('.... .... x... ....'),
      clap: R('.... .... x... ....'),
      hat: R('x.x. x.x. x.x. x3x4'),
      ohat: R('.... .... .... ..x.'),
      perc: R('.... ..x. .... ....'),
    },
  },
  drill: {
    nome: 'Drill',
    bpm: 142,
    swing: 0,
    passi: {
      kick: R('x... .... .x.. ....'),
      snare: R('.... .... x... ....'),
      clap: R('.... .... x... ....'),
      hat: R('x..x ..x. x..x ..x3'),
      ohat: R('.... .... .... ....'),
      perc: R('...x .... ...x ....'),
    },
  },
  boombap: {
    nome: 'Boom bap',
    bpm: 90,
    swing: 30,
    passi: {
      kick: R('x... ...x ..x. ....'),
      snare: R('.... x... .... x...'),
      clap: R('.... .... .... ....'),
      hat: R('x.x. x.x. x.x. x.x.'),
      ohat: R('.... .... .... ..x.'),
      perc: R('.... .... .... ....'),
    },
  },
  rnb: {
    nome: 'R&B',
    bpm: 75,
    swing: 15,
    passi: {
      kick: R('x... .... ..x. ....'),
      snare: R('.... x... .... x...'),
      clap: R('.... x... .... x...'),
      hat: R('xxxx xxxx xxxx xxxx'),
      ohat: R('.... .... .... ....'),
      perc: R('.... ...x .... ....'),
    },
  },
  lofi: {
    nome: 'Lo-fi',
    bpm: 82,
    swing: 40,
    passi: {
      kick: R('x... .... .x.. ....'),
      snare: R('.... x... .... x...'),
      clap: R('.... .... .... ....'),
      hat: R('x.x. x.x. x.x. x.x.'),
      ohat: R('.... .... .... ....'),
      perc: R('.... .... .... ..x.'),
    },
  },
};
export const ORDINE_GROOVE = ['trap', 'drill', 'boombap', 'rnb', 'lofi'];

/** I campi da mettere nella bozza per partire da un groove. */
export function applicaGroove(id) {
  const g = GROOVE[id];
  return { bpm: g.bpm, swing: g.swing, passi: Object.fromEntries(SUONI.map((s) => [s.id, [...g.passi[s.id]]])) };
}

// ---------- Annulla ----------
const MAX_STORIA = 50;
export const conStoria = (presente) => ({ passato: [], presente });

/** Nuovo stato: quello di prima va nella storia (se è cambiato qualcosa). */
export function registra(s, nuovo) {
  if (nuovo === s.presente) return s;
  return { passato: [...s.passato, s.presente].slice(-MAX_STORIA), presente: nuovo };
}

export function annulla(s) {
  if (!s.passato.length) return s;
  return { passato: s.passato.slice(0, -1), presente: s.passato[s.passato.length - 1] };
}
