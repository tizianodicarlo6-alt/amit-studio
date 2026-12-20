// Struttura del brano: il giro di 4 battute della bozza diventa un pezzo (Intro, Strofe, Ritornelli, Bridge, Outro).
// Ogni parte ha un tipo, quante battute dura e cosa suona (batteria, accordi, 808, melodia). Logica pura, testata.
// Ripreso e riprogettato dalla V2 (amit/src/features/bozza/music.js, StructureEditor.jsx).

const PASSI = 16;
const GIRO = 4; // battute del giro della bozza
const VOCI = ['batteria', 'accordi', 'basso', 'melodia', 'sample'];

export const MISURE = [4, 8, 12, 16, 24, 32];
// Tetto del brano: oltre, l'audio intero non sta nella memoria dell'iPhone (un brano rap ne ha 50-80)
export const MAX_BATTUTE = 128;

export const TIPI = [
  { id: 'intro', nome: 'Intro', battute: 4, suona: ['accordi', 'melodia', 'sample'] },
  { id: 'strofa', nome: 'Strofa', battute: 16, suona: ['batteria', 'accordi', 'basso', 'sample'] },
  { id: 'rit', nome: 'Ritornello', battute: 8, suona: ['batteria', 'accordi', 'basso', 'melodia', 'sample'] },
  { id: 'bridge', nome: 'Bridge', battute: 8, suona: ['accordi', 'basso', 'melodia', 'sample'] },
  { id: 'outro', nome: 'Outro', battute: 4, suona: ['accordi', 'melodia', 'sample'] },
];
export const tipo = (id) => TIPI.find((t) => t.id === id) || TIPI[1];

export const STRUTTURA_RAP = ['intro', 'rit', 'strofa', 'rit', 'strofa', 'rit', 'outro'];

let conta = 0;
const nuovoId = () => `p${Date.now().toString(36)}${(conta++).toString(36)}`;

export function nuovaParte(id) {
  const t = tipo(id);
  return { id: nuovoId(), tipo: t.id, battute: t.battute, suona: Object.fromEntries(VOCI.map((v) => [v, t.suona.includes(v)])) };
}

export const strutturaRap = () => STRUTTURA_RAP.map(nuovaParte);

/** Ripara una struttura letta dal database o da un backup. */
export function normalizzaStruttura(s) {
  if (!Array.isArray(s)) return [];
  return s
    .filter((p) => p && typeof p === 'object')
    .slice(0, 40)
    .map((p) => {
      const base = nuovaParte(p.tipo);
      const battute = MISURE.includes(p.battute) ? p.battute : base.battute;
      const suona = Object.fromEntries(VOCI.map((v) => [v, typeof p.suona?.[v] === 'boolean' ? p.suona[v] : base.suona[v]]));
      return { id: typeof p.id === 'string' && p.id ? p.id : base.id, tipo: base.tipo, battute, suona };
    })
    .filter((p, i, tutte) => tutte.slice(0, i + 1).reduce((a, x) => a + x.battute, 0) <= MAX_BATTUTE);
}

/** Ci sta ancora una parte di queste battute sotto il tetto? */
export const ciSta = (s, battute) => battuteTotali(s) + battute <= MAX_BATTUTE;

export const battuteTotali = (s) => s.reduce((a, p) => a + p.battute, 0);

/** La parte che suona alla battuta (da 0): { indice, parte, inizio }, o null se il brano è finito. */
export function parteAlla(s, battuta) {
  let inizio = 0;
  for (let i = 0; i < s.length; i++) {
    if (battuta < inizio + s[i].battute) return { indice: i, parte: s[i], inizio };
    inizio += s[i].battute;
  }
  return null;
}

/** Nomi da mostrare: "Strofa 1", "Strofa 2" se un tipo torna più volte. */
export function nomiParti(s) {
  const quante = {};
  for (const p of s) quante[p.tipo] = (quante[p.tipo] || 0) + 1;
  const visti = {};
  return s.map((p) => {
    visti[p.tipo] = (visti[p.tipo] || 0) + 1;
    return quante[p.tipo] > 1 ? `${tipo(p.tipo).nome} ${visti[p.tipo]}` : tipo(p.tipo).nome;
  });
}

/** Secondi del brano intero. */
export const durataBrano = (s, bpm) => (battuteTotali(s) * 4 * 60) / bpm;

export function duplicaParte(s, i) {
  const p = s[i];
  if (!p) return s;
  const copia = { ...p, id: nuovoId(), suona: { ...p.suona } };
  return [...s.slice(0, i + 1), copia, ...s.slice(i + 1)];
}

export function spostaParte(s, i, verso) {
  const j = i + verso;
  if (j < 0 || j >= s.length || !s[i]) return s;
  const n = [...s];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}

export const togliParte = (s, i) => s.filter((_, k) => k !== i);

/**
 * Dal passo del brano (da 0, gira in tondo) al passo del giro di 4 battute da suonare (0-63)
 * e a cosa suona. Ogni parte riparte dalla prima battuta del giro.
 */
export function passoNelBrano(s, passo) {
  const tot = battuteTotali(s) * PASSI;
  if (!tot) return null;
  const q = ((passo % tot) + tot) % tot;
  const battuta = Math.floor(q / PASSI);
  const { indice, parte, inizio } = parteAlla(s, battuta);
  const giro = ((battuta - inizio) % GIRO) * PASSI + (q % PASSI);
  return { indice, giro, suona: parte.suona, battuta, nellaParte: battuta - inizio };
}
