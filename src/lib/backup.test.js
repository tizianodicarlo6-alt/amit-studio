import test from 'node:test';
import assert from 'node:assert/strict';
import { creaBackup, noteDaRipristinare } from './backup.js';

const note = [
  { id: 1, titolo: 'Primo', testo: 'uno', finita: 0, creata: 10, modificata: 20 },
  { id: 2, titolo: '', testo: 'due', finita: 1, creata: 30, modificata: 40 },
];

test('il backup contiene tutte le note senza id, con il titolo', () => {
  const b = creaBackup(note, 99);
  assert.equal(b.app, 'amit-studio');
  assert.equal(b.note.length, 2);
  assert.equal(b.note[1].finita, true);
  assert.equal(b.note[0].id, undefined);
  assert.equal(b.note[0].titolo, 'Primo');
});

test('il ripristino non duplica le note già presenti', () => {
  const b = JSON.parse(JSON.stringify(creaBackup(note)));
  assert.equal(noteDaRipristinare(b, note).length, 0);
  const nuove = noteDaRipristinare(b, [note[0]]);
  assert.equal(nuove.length, 1);
  assert.equal(nuove[0].testo, 'due');
  assert.equal(nuove[0].finita, 1);
});

test('un backup vecchio senza titolo si ripristina con il titolo vuoto', () => {
  const vecchio = { app: 'amit-studio', versione: 1, note: [{ testo: 'barre', finita: false, creata: 5, modificata: 6 }] };
  const r = noteDaRipristinare(vecchio, []);
  assert.equal(r.length, 1);
  assert.equal(r[0].titolo, '');
});

test('un file sbagliato dà un errore chiaro', () => {
  assert.throws(() => noteDaRipristinare({ ciao: 1 }, []), /non è un backup/);
});
