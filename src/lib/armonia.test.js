import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTUTE,
  TONALITA,
  scala,
  accordo,
  nomeAccordo,
  giriPer,
  nota808,
  nome808,
  normalizzaArmonia,
  bassoDagliAccordi,
  note808,
  cambia808,
  armoniaVuota,
} from './armonia.js';

test('24 tonalità, maggiori e minori', () => {
  assert.equal(TONALITA.length, 24);
  assert.ok(TONALITA.includes('Am') && TONALITA.includes('C') && TONALITA.includes('F#m'));
});

test('scala di La minore e Do maggiore', () => {
  assert.deepEqual(scala('Am'), { radice: 9, minore: true, passi: [0, 2, 3, 5, 7, 8, 10] });
  assert.equal(scala('C').minore, false);
  assert.equal(scala('tonalità strana').radice, 9); // si torna a La minore
});

test('accordi e nomi in La minore: i iv VI VII', () => {
  assert.deepEqual(accordo('Am', 0), [57, 60, 64]); // La Do Mi
  assert.equal(nomeAccordo('Am', 0), 'Am');
  assert.equal(nomeAccordo('Am', 3), 'Dm');
  assert.equal(nomeAccordo('Am', 5), 'F');
  assert.equal(nomeAccordo('Am', 6), 'G');
  assert.equal(nomeAccordo('Am', 1), 'Bdim');
  assert.equal(nomeAccordo('C', 4), 'G');
  assert.equal(nomeAccordo('Am', null), '');
});

test('giri pronti: minori per le tonalità minori', () => {
  assert.ok(giriPer('Am').some((g) => g.id === 'dark'));
  assert.ok(giriPer('C').some((g) => g.id === 'solare'));
});

test("808: la riga 0 è la tonica nell'ottava bassa, la riga 7 un'ottava sopra", () => {
  assert.equal(nota808('Am', 0), 33); // La1
  assert.equal(nota808('Am', 7), 45);
  assert.equal(nota808('Am', 2), 36); // Do2
  assert.equal(nome808('Am', 0), 'A');
  assert.equal(nome808('Am', 2), 'C');
  // le tonalità alte scendono: mai sopra Mi2 come tonica
  assert.ok(nota808('B', 0) <= 40);
});

test('normalizza: campi mancanti e valori fuori misura', () => {
  const a = normalizzaArmonia({ accordi: [0, 9, 'x'], basso: [3, 99] });
  assert.equal(a.tonalita, 'Am');
  assert.equal(a.strumento, 'pad');
  assert.equal(normalizzaArmonia({ strumento: 'piano' }).strumento, 'piano');
  assert.deepEqual(a.accordi, [0, null, null, null]);
  assert.equal(a.basso.length, BATTUTE * 16);
  assert.equal(a.basso[0], 3);
  assert.equal(a.basso[1], null);
  assert.ok(armoniaVuota(normalizzaArmonia({})));
});

test('808 dagli accordi: suona dove suona la cassa, sulla tonica di ogni battuta', () => {
  const kick = Array(16).fill(0);
  kick[0] = 1;
  kick[10] = 1;
  const basso = bassoDagliAccordi([0, 5, 3, 6], kick);
  assert.equal(basso[0], 0);
  assert.equal(basso[10], 0);
  assert.equal(basso[16], 5);
  assert.equal(basso[26], 5);
  assert.equal(basso[48], 6);
  assert.equal(basso[1], null);
  // senza cassa: sul primo e sul nono passo
  const senza = bassoDagliAccordi([0, null, null, null], Array(16).fill(0));
  assert.equal(senza[0], 0);
  assert.equal(senza[8], 0);
  assert.equal(senza[16], 0); // battuta senza accordo: tiene quello prima
});

test("note dell'808: ognuna dura fino alla nota dopo, al massimo una battuta", () => {
  const basso = Array(64).fill(null);
  basso[0] = 0;
  basso[6] = 2;
  basso[40] = 4;
  assert.deepEqual(note808(basso), [
    { passo: 0, riga: 0, durata: 6 },
    { passo: 6, riga: 2, durata: 16 },
    { passo: 40, riga: 4, durata: 16 },
  ]);
  // l'ultima nota non va oltre la fine del giro
  basso[60] = 1;
  assert.equal(note808(basso).at(-1).durata, 4);
});

test('tocco sulla griglia 808: una sola nota per passo', () => {
  let b = Array(64).fill(null);
  b = cambia808(b, 5, 3);
  assert.equal(b[5], 3);
  b = cambia808(b, 5, 1);
  assert.equal(b[5], 1);
  b = cambia808(b, 5, 1);
  assert.equal(b[5], null);
});

test('melodia: due ottave della scala, note fino a un quarto', async () => {
  const { notaMelodia, nomeMelodia, noteMelodia, RIGHE_MELODIA } = await import('./armonia.js');
  assert.equal(RIGHE_MELODIA, 15);
  assert.equal(notaMelodia('Am', 0), 57); // La3
  assert.equal(notaMelodia('Am', 7), 69); // La4
  assert.equal(notaMelodia('C', 0), 60);
  assert.equal(nomeMelodia('Am', 2), 'C');
  const m = Array(64).fill(null);
  m[0] = 0;
  m[12] = 4;
  assert.deepEqual(noteMelodia(m), [
    { passo: 0, riga: 0, durata: 4 },
    { passo: 12, riga: 4, durata: 4 },
  ]);
});

test('mix e melodia nella bozza: valori base e riparati', () => {
  const a = normalizzaArmonia({ mix: { batteria: 150, accordi: -3 }, melodia: [14, 15], suonoMelodia: 'pluck' });
  assert.deepEqual(a.mix, { batteria: 100, accordi: 0, basso: 85, melodia: 70, sample: 75 });
  assert.equal(a.melodia[0], 14);
  assert.equal(a.melodia[1], null);
  assert.equal(a.suonoMelodia, 'pluck');
  const m = normalizzaArmonia({});
  m.melodia[3] = 1;
  assert.equal(armoniaVuota(m), false);
});

test('battuta senza accordo: tiene quello di prima, anche dal giro precedente', async () => {
  const { accordoTenuto } = await import('./armonia.js');
  assert.deepEqual([0, 1, 2, 3].map((i) => accordoTenuto([0, null, null, null], i)), [0, 0, 0, 0]);
  assert.deepEqual([0, 1, 2, 3].map((i) => accordoTenuto([null, null, 5, null], i)), [5, 5, 5, 5]);
  assert.deepEqual([0, 1, 2, 3].map((i) => accordoTenuto([0, 5, null, 6], i)), [0, 5, 5, 6]);
  assert.equal(accordoTenuto([null, null, null, null], 2), null);
});
