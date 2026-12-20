// Armonia della bozza di beat: tonalità, accordi (uno per battuta) e 808 con le note. Logica pura, testata in armonia.test.js.
// La batteria è di una battuta e si ripete; accordi e 808 durano BATTUTE battute (il giro).
// Nella bozza: { tonalita: 'Am', accordi: [grado 0-6 | null] × 4, basso: [riga 0-7 | null] × 64 }.
// Teoria ripresa dalla V2 (amit/src/features/bozza/music.js).

export const BATTUTE = 4;

// Suono degli accordi e della melodia
export const STRUMENTI = [
  { id: 'pad', nome: 'Pad' },
  { id: 'piano', nome: 'Piano' },
  { id: 'campane', nome: 'Campane' },
  { id: 'pluck', nome: 'Pluck' },
];

// Le parti del mix (volume 0-100; 0 = spenta)
export const PARTI = [
  { id: 'batteria', nome: 'Batteria' },
  { id: 'accordi', nome: 'Accordi' },
  { id: 'basso', nome: '808' },
  { id: 'melodia', nome: 'Melodia' },
  { id: 'sample', nome: 'Sample' },
];
const MIX_BASE = { batteria: 90, accordi: 60, basso: 85, melodia: 70, sample: 75 };
const PASSI_GIRO = BATTUTE * 16;

const NOMI = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const TONALITA = NOMI.flatMap((n) => [`${n}m`, n]);
const NOMI_IT = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
/** "Am" → "La minore" */
export function nomeTonalita(t) {
  const { radice, minore } = scala(t);
  return `${NOMI_IT[radice]} ${minore ? 'minore' : 'maggiore'}`;
}

const MAGGIORE = [0, 2, 4, 5, 7, 9, 11];
const MINORE = [0, 2, 3, 5, 7, 8, 10]; // minore naturale

export function scala(t) {
  const id = TONALITA.includes(t) ? t : 'Am';
  const minore = id.endsWith('m');
  const radice = NOMI.indexOf(minore ? id.slice(0, -1) : id);
  return { radice, minore, passi: minore ? MINORE : MAGGIORE };
}

/** Triade del grado (0-6) intorno al Do centrale basso (MIDI 48+). */
export function accordo(t, grado, base = 48) {
  const { radice, passi } = scala(t);
  const tonica = base + ((radice - (base % 12) + 12) % 12);
  return [0, 2, 4].map((k) => {
    const i = grado + k;
    return tonica + passi[i % 7] + 12 * Math.floor(i / 7);
  });
}

const ROMANI_MIN = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
const ROMANI_MAG = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];

export function nomeAccordo(t, grado) {
  if (grado == null) return '';
  const { radice, minore, passi } = scala(t);
  const romano = (minore ? ROMANI_MIN : ROMANI_MAG)[grado];
  const tipo = romano.includes('°') ? 'dim' : romano === romano.toLowerCase() ? 'm' : '';
  return NOMI[(radice + passi[grado]) % 12] + tipo;
}

// Giri di accordi pronti (gradi), pensati per il rap
const GIRI = {
  minore: [
    { id: 'dark', nome: 'Dark', gradi: [0, 5, 2, 6] },
    { id: 'triste', nome: 'Triste', gradi: [0, 3, 5, 4] },
    { id: 'epico', nome: 'Epico', gradi: [0, 5, 3, 6] },
    { id: 'drill', nome: 'Drill', gradi: [0, 0, 5, 6] },
    { id: 'notte', nome: 'Notte', gradi: [0, 3, 0, 4] },
  ],
  maggiore: [
    { id: 'solare', nome: 'Solare', gradi: [0, 4, 5, 3] },
    { id: 'soul', nome: 'Soul', gradi: [3, 4, 2, 5] },
    { id: 'chill', nome: 'Chill', gradi: [0, 5, 3, 4] },
  ],
};
export const giriPer = (t) => (scala(t).minore ? GIRI.minore : GIRI.maggiore);

/** Nota MIDI della riga dell'808 (0-6 gradi della scala, 7 = tonica un'ottava sopra). Tonica tra Do1 e Si1… Mi2. */
export function nota808(t, riga) {
  const { radice, passi } = scala(t);
  let tonica = 24 + radice; // Do1 = 24
  if (tonica < 28) tonica += 12; // sotto Mi1 l'808 non si sente sul telefono
  return tonica + passi[riga % 7] + 12 * Math.floor(riga / 7);
}
export const nome808 = (t, riga) => NOMI[nota808(t, riga) % 12];

const grado = (v) => (Number.isInteger(v) && v >= 0 && v <= 6 ? v : null);
const riga = (v) => (Number.isInteger(v) && v >= 0 && v <= 7 ? v : null);
const rigaMelodia = (v) => (Number.isInteger(v) && v >= 0 && v <= RIGHE_MELODIA - 1 ? v : null);
const volume = (v, base) => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : base);

/** Righe della melodia: due ottave della scala (0 = tonica bassa, 14 = due ottave sopra). */
export const RIGHE_MELODIA = 15;
/** Nota MIDI della riga della melodia, intorno al La sopra il Do centrale. */
export function notaMelodia(t, r) {
  const { radice, passi } = scala(t);
  let tonica = 60 + radice; // tonica tra Do4 e Si4
  if (tonica > 66) tonica -= 12; // non troppo acuta
  return tonica + passi[r % 7] + 12 * Math.floor(r / 7);
}
const NOMI_NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const nomeMelodia = (t, r) => NOMI_NOTE[notaMelodia(t, r) % 12];

export function normalizzaArmonia(b = {}) {
  const acc = Array.isArray(b.accordi) ? b.accordi : [];
  const bas = Array.isArray(b.basso) ? b.basso : [];
  return {
    tonalita: TONALITA.includes(b.tonalita) ? b.tonalita : 'Am',
    strumento: STRUMENTI.some((x) => x.id === b.strumento) ? b.strumento : 'pad',
    suonoMelodia: STRUMENTI.some((x) => x.id === b.suonoMelodia) ? b.suonoMelodia : 'piano',
    melodia: Array.from({ length: PASSI_GIRO }, (_, i) => rigaMelodia(Array.isArray(b.melodia) ? b.melodia[i] : null)),
    mix: Object.fromEntries(PARTI.map((p) => [p.id, volume(b.mix?.[p.id], MIX_BASE[p.id])])),
    accordi: Array.from({ length: BATTUTE }, (_, i) => grado(acc[i])),
    basso: Array.from({ length: PASSI_GIRO }, (_, i) => riga(bas[i])),
  };
}

export const armoniaVuota = (b) => b.accordi.every((a) => a == null) && b.basso.every((n) => n == null) && b.melodia.every((n) => n == null);

/** 808 che segue gli accordi: una nota dove suona la cassa (o sul 1° e 9° passo), sulla tonica dell'accordo della battuta. */
export function bassoDagliAccordi(accordi, kick = []) {
  let colpi = kick.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (!colpi.length) colpi = [0, 8];
  const basso = Array(PASSI_GIRO).fill(null);
  let ultimo = null;
  for (let b = 0; b < BATTUTE; b++) {
    const g = accordi[b] ?? ultimo;
    if (g == null) continue;
    ultimo = g;
    for (const c of colpi) basso[b * 16 + c] = g;
  }
  return basso;
}

/** Le note da suonare: ognuna dura fino alla nota dopo (al massimo `max` passi, mai oltre la fine del giro). */
export function noteDi(righe, max = 16) {
  const out = [];
  for (let i = 0; i < righe.length; i++) {
    if (righe[i] == null) continue;
    let j = i + 1;
    while (j < righe.length && righe[j] == null) j++;
    out.push({ passo: i, riga: righe[i], durata: Math.min(max, j - i) });
  }
  return out;
}
/** 808: ogni nota dura fino alla nota dopo, al massimo una battuta. */
export const note808 = (basso) => noteDi(basso, 16);
/** Melodia: ogni nota dura fino alla nota dopo, al massimo un quarto (4 passi). */
export const noteMelodia = (melodia) => noteDi(melodia, 4);

/** Tocco sulla griglia dell'808: mette la nota, la cambia, o la toglie se è la stessa. */
export function cambia808(basso, passo, r) {
  return basso.map((v, i) => (i === passo ? (v === r ? null : r) : v));
}

/**
 * L'accordo che suona nella battuta: il suo, oppure quello di prima (anche dal giro precedente, perché il giro si ripete).
 * Così una battuta vuota tiene l'accordo, e piano, campane e pluck lo risuonano a ogni battuta.
 */
export function accordoTenuto(accordi, battuta) {
  for (let k = 0; k < BATTUTE; k++) {
    const g = accordi[(battuta - k + BATTUTE) % BATTUTE];
    if (g != null) return g;
  }
  return null;
}
