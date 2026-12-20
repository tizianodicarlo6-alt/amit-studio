import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaMidi, armatura, nomeFile } from './midi.js';
import { nuovaBozza } from './bozza.js';

const ascii = (u8, da, n) => String.fromCharCode(...u8.slice(da, da + n));

function contaNote(u8) {
  // conta i "note on" (0x9n con forza > 0) leggendo i byte delle tracce
  let n = 0;
  for (let i = 0; i < u8.length - 2; i++) if ((u8[i] & 0xf0) === 0x90 && u8[i + 2] > 0 && u8[i + 1] < 128) n++;
  return n;
}

test('file MIDI valido: intestazione e 5 tracce', () => {
  const m = creaMidi(nuovaBozza(1), 1);
  assert.equal(ascii(m, 0, 4), 'MThd');
  assert.equal(m[11], 5); // tracce
  assert.equal((m[12] << 8) | m[13], 96);
  assert.equal(ascii(m, 14, 4), 'MTrk');
});

test('note di batteria, accordi, 808 e melodia', () => {
  const b = nuovaBozza(1);
  b.passi.kick[0] = 1;
  b.accordi = [0, null, null, null];
  b.basso[0] = 0;
  b.melodia[4] = 2;
  const vuoto = contaNote(creaMidi(nuovaBozza(1), 1));
  const pieno = contaNote(creaMidi(b, 1));
  // 4 cassa (una per battuta) + 3 note dell'accordo + 1 808 + 1 melodia
  assert.equal(pieno - vuoto, 9);
  // due giri = il doppio
  assert.equal(contaNote(creaMidi(b, 2)) - vuoto, 18);
});

test('armatura: La minore senza alterazioni, Mi minore un diesis', () => {
  assert.deepEqual(armatura('Am'), { sf: 0, minore: true });
  assert.deepEqual(armatura('Em'), { sf: 1, minore: true });
  assert.deepEqual(armatura('F'), { sf: -1, minore: false });
});

test('nome dei file pulito', () => {
  assert.equal(nomeFile('Notte a Roma!', 140, 'F#m'), 'notte-a-roma-140bpm-Fdiesism');
  assert.equal(nomeFile('', 90, 'Am'), 'bozza-90bpm-Am');
});
