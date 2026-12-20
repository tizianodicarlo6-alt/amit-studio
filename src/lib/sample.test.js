import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tagliaInizio,
  normalizza,
  battuteDelLoop,
  adattaLoop,
  tagliaRegistrazione,
  colpoProprio,
  seguiTonalita,
  normalizzaSample,
  normalizzaSuoniPad,
  audioDellaBozza,
  rimappaAudio,
  nomeDaFile,
  DURATA_COLPO,
} from './sample.js';

const SR = 8000;
const seno = (sec, ampiezza = 0.5, f = 220) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => ampiezza * Math.sin((2 * Math.PI * f * i) / SR));
const picco = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const conSilenzio = (sec, x) => {
  const y = new Float32Array(Math.round(sec * SR) + x.length);
  y.set(x, Math.round(sec * SR));
  return y;
};

test('toglie il silenzio iniziale, lascia stare un suono che parte subito', () => {
  const x = conSilenzio(0.5, seno(1));
  const t = tagliaInizio(x, SR);
  assert.ok(Math.abs(x.length - t.length - 0.5 * SR) < 0.01 * SR);
  const s = seno(1);
  assert.equal(tagliaInizio(s, SR).length, s.length);
});

test('normalizza: il punto più forte arriva a 0.89, mai sopra; i suoni piani salgono al massimo ×8', () => {
  assert.ok(Math.abs(picco(normalizza(seno(0.2, 0.3))) - 0.89) < 0.01);
  assert.ok(picco(normalizza(seno(0.2, 1.6))) <= 0.891, 'troppo forte: si abbassa');
  assert.ok(Math.abs(picco(normalizza(seno(0.2, 0.01))) - 0.08) < 0.005, 'quasi silenzio: non diventa rumore forte');
  const zero = new Float32Array(10);
  assert.equal(normalizza(zero), zero);
});

test('battute del loop: dal BPM del file, anche se è la metà o il doppio', () => {
  // 4 battute a 90 BPM = 10.67 s; il rilevatore dice 180 (doppio)
  const x = new Float32Array(Math.round(((4 * 240) / 90) * SR));
  assert.deepEqual(battuteDelLoop(x, SR, 100, () => ({ bpm: 180 })), { battute: 4, bpmOrigine: 90 });
  // con la bozza a 170 è più comodo leggerlo come 8 battute a 180 (si stira meno)
  assert.deepEqual(battuteDelLoop(x, SR, 170, () => ({ bpm: 180 })), { battute: 8, bpmOrigine: 180 });
  // BPM non riconosciuto: si usa quello della bozza (2 battute a 120 = 4 s)
  const y = new Float32Array(4 * SR);
  assert.deepEqual(battuteDelLoop(y, SR, 120, () => ({ bpm: null })), { battute: 2, bpmOrigine: null });
  // troppo corto per cercare il BPM: 1 battuta a 140
  const z = new Float32Array(Math.round(1.7 * SR));
  assert.equal(battuteDelLoop(z, SR, 140, () => assert.fail('non deve cercare il BPM')).battute, 1);
});

test('adatta il loop: lungo esattamente le battute al BPM della bozza, intonato se serve', () => {
  const finto = { stira: (x, sr, f) => new Float32Array(Math.round(x.length * f)).fill(0.5), intona: (y) => y.map((v) => v / 2) };
  const y = adattaLoop(seno(3), SR, { bpm: 120, battute: 2 }, finto);
  assert.equal(y.length, 4 * SR); // 2 battute a 120 = 4 s
  assert.equal(y[0], 0, 'parte sfumato (niente clic)');
  assert.equal(y[2 * SR], 0.5);
  const z = adattaLoop(seno(3), SR, { bpm: 120, battute: 2, semitoni: 3 }, finto);
  assert.equal(z[2 * SR], 0.25, 'intonato');
});

test('taglia la registrazione sulla battuta: dall\'inizio giusto, lunga esattamente N battute', () => {
  const x = Float32Array.from({ length: 10 * SR }, (_, i) => i / SR);
  const y = tagliaRegistrazione(x, SR, { inizio: 1.5, bpm: 120, battute: 2 });
  assert.equal(y.length, 4 * SR);
  assert.ok(Math.abs(y[SR] - 2.5) < 1e-3, 'un secondo dopo la battuta 1');
  // registrazione più corta del giro: il resto è silenzio, la lunghezza resta giusta
  assert.equal(tagliaRegistrazione(new Float32Array(SR), SR, { inizio: 0, bpm: 120, battute: 1 }).length, 2 * SR);
});

test('suono proprio del pad: senza silenzio, al massimo 2 secondi, volume pieno', () => {
  const c = colpoProprio(conSilenzio(0.4, seno(5, 0.2)), SR);
  assert.equal(c.length, DURATA_COLPO * SR);
  assert.ok(picco(c) > 0.85 && picco(c) <= 0.891);
  assert.equal(Math.abs(c[c.length - 1]), 0, 'coda sfumata');
});

test('cambia tonalità: il sample segue la radice per la via più corta', () => {
  assert.equal(seguiTonalita(0, 'Am', 'Cm'), 3);
  assert.equal(seguiTonalita(0, 'Am', 'Fm'), -4);
  assert.equal(seguiTonalita(2, 'C', 'D'), 4);
  assert.equal(seguiTonalita(11, 'C', 'F'), 4, 'oltre 12 torna indietro di un\'ottava');
  // andata e ritorno di mezza ottava: si torna a 0, non sale di un'ottava
  assert.equal(seguiTonalita(seguiTonalita(0, 'C', 'F#'), 'F#', 'C'), 0);
});

test('ripara sample e suoni dei pad', () => {
  assert.equal(normalizzaSample(null), null);
  assert.equal(normalizzaSample({ nome: 'x' }), null);
  assert.deepEqual(normalizzaSample({ audioId: 7, nome: 'Piano', battute: 3, semitoni: 30 }), { audioId: 7, nome: 'Piano', battute: 4, semitoni: 6, bpmOrigine: null });
  assert.deepEqual(normalizzaSuoniPad({ kick: { audioId: 3, nome: 'Mia' }, boh: { audioId: 4 }, snare: {} }), { kick: { audioId: 3, nome: 'Mia' } });
});

test('audio della bozza e nuovi id dopo un ripristino', () => {
  const b = { sample: { audioId: 1, nome: 's' }, suoniPad: { kick: { audioId: 2, nome: 'k' }, hat: { audioId: 9, nome: 'h' } } };
  assert.deepEqual(audioDellaBozza(b), [1, 2, 9]);
  const r = rimappaAudio(b, new Map([[1, 11], [2, 12]]));
  assert.equal(r.sample.audioId, 11);
  assert.deepEqual(r.suoniPad, { kick: { audioId: 12, nome: 'k' } });
  assert.equal(rimappaAudio(b, new Map()).sample, null);
});

test('nome dal file', () => {
  assert.equal(nomeDaFile('Loop Chitarra 90bpm.wav'), 'Loop Chitarra 90bpm');
  assert.equal(nomeDaFile(''), 'Sample');
});
