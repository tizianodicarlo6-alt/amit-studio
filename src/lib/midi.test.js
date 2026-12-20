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
  // 4 cassa (una per battuta) + accordo tenuto su 4 battute (3 note × 4) + 1 808 + 1 melodia
  assert.equal(pieno - vuoto, 18);
  // due giri = il doppio
  assert.equal(contaNote(creaMidi(b, 2)) - vuoto, 36);
});

test('con lo swing una nota finisce prima che inizi la successiva', () => {
  const b = nuovaBozza(1);
  b.swing = 40;
  b.basso[1] = 0;
  b.basso[2] = 0;
  const m = creaMidi(b, 1);
  // cerco i tick assoluti di note on/off del canale 808 (2)
  const eventi = [];
  let i = 14;
  while (i < m.length) {
    const lung = (m[i + 4] << 24) | (m[i + 5] << 16) | (m[i + 6] << 8) | m[i + 7];
    let j = i + 8;
    const fine = j + lung;
    let tick = 0;
    let stato = 0;
    while (j < fine) {
      let v = 0;
      let c;
      do {
        c = m[j++];
        v = (v << 7) | (c & 0x7f);
      } while (c & 0x80);
      tick += v;
      if (m[j] === 0xff) {
        const len = m[j + 2];
        j += 3 + len;
        continue;
      }
      if (m[j] & 0x80) stato = m[j++];
      const d1 = m[j++];
      const d2 = m[j++];
      if ((stato & 0x0f) === 2) eventi.push({ tick, on: (stato & 0xf0) === 0x90 && d2 > 0, nota: d1 });
    }
    i = fine;
  }
  const [on1, off1, on2] = [eventi.find((e) => e.on), eventi.find((e) => !e.on), eventi.filter((e) => e.on)[1]];
  assert.ok(on1 && off1 && on2);
  assert.ok(off1.tick <= on2.tick, `fine ${off1.tick} dopo l'inizio ${on2.tick}`);
});

test('le parti spente nel Mix non vanno nel MIDI', () => {
  const b = nuovaBozza(1);
  b.basso[0] = 0;
  b.mix = { batteria: 90, accordi: 60, basso: 0, melodia: 70 };
  assert.equal(contaNote(creaMidi(b, 1)), contaNote(creaMidi(nuovaBozza(1), 1)));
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

test('brano: tutta la struttura, con le parti spente e i nomi delle parti', async () => {
  const { strutturaRap, battuteTotali } = await import('./struttura.js');
  const b = nuovaBozza(1);
  b.passi.kick[0] = 1; // una cassa per battuta
  b.struttura = strutturaRap(); // 64 battute: intro 4 e outro 4 senza batteria
  const m = creaMidi(b, 2, { brano: true });
  // solo le note della batteria (canale 10): i segnaposto delle parti aggiungono byte che il contatore semplice scambia per note
  const casse = [...m].filter((x, i) => x === 0x99 && m[i + 1] === 36 && m[i + 2] > 0).length;
  assert.equal(casse, battuteTotali(b.struttura) - 8);
  const testoFile = String.fromCharCode(...m);
  for (const nome of ['Intro', 'Ritornello 1', 'Strofa 2', 'Outro']) assert.ok(testoFile.includes(nome), nome);
  // senza struttura, o senza brano: il giro come prima (2 giri = 8 battute)
  assert.equal(contaNote(creaMidi(b, 2)), 8);
  assert.equal(contaNote(creaMidi({ ...b, struttura: [] }, 2, { brano: true })), 8);
});

test('brano: 808 e melodia ripartono dal giro a ogni parte', async () => {
  const { nuovaParte } = await import('./struttura.js');
  const b = nuovaBozza(1);
  b.basso[16] = 0; // 808 sulla seconda battuta del giro
  b.struttura = [nuovaParte('strofa'), nuovaParte('rit')].map((p) => ({ ...p, battute: 4 }));
  b.struttura[1].battute = 8;
  // strofa 4 battute = 1 giro, rit 8 = 2 giri → 3 note
  assert.equal(contaNote(creaMidi(b, 1, { brano: true })), 3);
});
