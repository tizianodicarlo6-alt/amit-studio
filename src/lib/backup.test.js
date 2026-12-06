import test from 'node:test';
import assert from 'node:assert/strict';
import { creaBackup, noteDaRipristinare } from './backup.js';

const note = [
  { id: 1, testo: 'uno', finita: 0, creata: 10, modificata: 20 },
  { id: 2, testo: 'due', finita: 1, creata: 30, modificata: 40 },
];

test('il backup contiene tutte le note senza id', () => {
  const b = creaBackup(note, 99);
  assert.equal(b.app, 'amit-studio');
  assert.equal(b.note.length, 2);
  assert.equal(b.note[1].finita, true);
  assert.equal(b.note[0].id, undefined);
});

test('il ripristino non duplica le note già presenti', () => {
  const b = JSON.parse(JSON.stringify(creaBackup(note)));
  assert.equal(noteDaRipristinare(b, note).length, 0);
  const nuove = noteDaRipristinare(b, [note[0]]);
  assert.equal(nuove.length, 1);
  assert.equal(nuove[0].testo, 'due');
  assert.equal(nuove[0].finita, 1);
});

test('un file sbagliato dà un errore chiaro', () => {
  assert.throws(() => noteDaRipristinare({ ciao: 1 }, []), /non è un backup/);
});
