import test from 'node:test';
import assert from 'node:assert/strict';
import { titolo, anteprima, blocchi, conteggi, cerca, nomeFile, normalizza, dataBreve } from './testo.js';

test('il titolo è la prima riga scritta', () => {
  assert.equal(titolo('\n\n  Stato d\'animo  \nseconda riga'), "Stato d'animo");
  assert.equal(titolo(''), 'Nuova nota');
  assert.equal(titolo('   \n  '), 'Nuova nota');
  assert.ok(titolo('a'.repeat(200)).endsWith('…'));
});

test("l'anteprima è la seconda riga scritta", () => {
  assert.equal(anteprima('Titolo\n\nprima barra\nseconda'), 'prima barra');
  assert.equal(anteprima('Solo titolo'), '');
});

test('i blocchi sono separati dalle righe vuote', () => {
  const t = 'uno\ndue\n\n\ntre\nquattro\ncinque\n   \nsei\n';
  assert.deepEqual(blocchi(t), [['uno', 'due'], ['tre', 'quattro', 'cinque'], ['sei']]);
  assert.deepEqual(blocchi(''), []);
  assert.deepEqual(conteggi('Titolo\n\n' + t), { blocchi: 3, righe: 6 });
  assert.deepEqual(conteggi('Solo titolo'), { blocchi: 0, righe: 0 });
});

test('la ricerca ignora maiuscole e accenti', () => {
  const note = [
    { id: 1, testo: 'Città di notte\nle luci spente' },
    { id: 2, testo: 'Altro\nniente' },
  ];
  assert.equal(normalizza('CITTÀ'), 'citta');
  const r = cerca(note, 'citta');
  assert.equal(r.length, 1);
  assert.equal(r[0].nota.id, 1);
  assert.equal(r[0].riga, 'Città di notte');
  assert.equal(cerca(note, '').length, 2);
});

test('"-ore" trova le parole che finiscono così', () => {
  const note = [
    { id: 1, testo: 'Ho il cuore spento\nfuori fa rumore' },
    { id: 2, testo: 'ore e ore' },
    { id: 3, testo: 'amori finiti' },
  ];
  const r = cerca(note, '-ore');
  assert.deepEqual(r.map((x) => x.nota.id), [1]);
  assert.equal(r[0].riga, 'Ho il cuore spento');
});

test('il nome file viene dal titolo, senza caratteri vietati', () => {
  assert.equal(nomeFile('Armonia | Stato d\'animo\nbarre'), "Armonia Stato d'animo.txt");
  assert.equal(nomeFile(''), 'Nuova nota.txt');
});

test('data breve', () => {
  const adesso = new Date(2026, 11, 6, 18, 0).getTime();
  assert.equal(dataBreve(new Date(2026, 11, 5, 10, 0).getTime(), adesso), 'ieri');
  assert.match(dataBreve(new Date(2026, 11, 6, 9, 5).getTime(), adesso), /09[:.]05/);
  assert.match(dataBreve(new Date(2026, 10, 3).getTime(), adesso), /3 nov/);
});
