import test from 'node:test';
import assert from 'node:assert/strict';
import { righeDaCantare, rigaAlTempo, durataBattuta, nomeProvino, contaTracce } from './studio.js';

const testo = 'Strofa\nHo perso la voce in mezzo alla città\ne la notte non parla\n\nRitornello\nmi guarda e se ne va\n';

test('le righe da cantare saltano righe vuote e etichette, ma ricordano la sezione', () => {
  const r = righeDaCantare(testo);
  assert.equal(r.length, 3);
  assert.deepEqual(r[0], { testo: 'Ho perso la voce in mezzo alla città', sezione: 'Strofa' });
  assert.equal(r[2].sezione, 'Ritornello');
  assert.deepEqual(righeDaCantare(''), []);
});

test('una battuta dura 4 battiti', () => {
  assert.equal(durataBattuta(100), 2.4);
  assert.equal(durataBattuta(0), 2.4); // senza BPM: 100 di riserva
});

test('la riga accesa segue le battute dal punto di attacco', () => {
  const o = { bpm: 100, attacco: 4.8, righe: 3 };
  assert.equal(rigaAlTempo(0, o), -1); // prima dell'attacco: niente
  assert.equal(rigaAlTempo(4.8, o), 0);
  assert.equal(rigaAlTempo(7.3, o), 1);
  assert.equal(rigaAlTempo(99, o), 2); // dopo l'ultima resta sull'ultima
  assert.equal(rigaAlTempo(5, { ...o, righe: 0 }), -1);
});

test('il nome del provino ha titolo e data', () => {
  assert.equal(nomeProvino('Notte a Roma', new Date(2026, 11, 9)), 'Notte a Roma - provino 2026-12-09.wav');
  assert.equal(nomeProvino('', new Date(2026, 0, 2)), 'Provino 2026-01-02.wav');
  assert.equal(nomeProvino('a/b:c', new Date(2026, 0, 2)), 'abc - provino 2026-01-02.wav');
});

test('conta le tracce per ruolo', () => {
  const t = [{ ruolo: 'main' }, { ruolo: 'double' }, { ruolo: 'double' }, {}];
  assert.deepEqual(contaTracce(t), { main: 2, double: 2, adlib: 0 });
});

import { segmentiAccesi, posizioneTacca, contatore, numeroTake } from './studio.js';

test('il livello del microfono diventa tacche accese (scala da -48 a 0 dB)', () => {
  assert.equal(segmentiAccesi(0, 24), 0);
  assert.equal(segmentiAccesi(1, 24), 24); // 0 dBFS: tutto acceso
  assert.equal(segmentiAccesi(0.251, 24), 18); // circa -12 dB
  assert.equal(segmentiAccesi(0.001, 24), 0); // -60 dB: sotto la scala
  assert.equal(posizioneTacca(-12, 24), 18);
});

test('il contatore è da registratore: minuti, secondi e decimi', () => {
  assert.equal(contatore(42.34), '00:42.3');
  assert.equal(contatore(125.06), '02:05.0');
  assert.equal(contatore(-1), '00:00.0');
});

test('le take sono numerate in ordine, con due cifre', () => {
  const t = [{ id: 7, creata: 30 }, { id: 3, creata: 10 }, { id: 9, creata: 20 }];
  const n = numeroTake(t);
  assert.equal(n.get(3), '01');
  assert.equal(n.get(9), '02');
  assert.equal(n.get(7), '03');
});
