import test from 'node:test';
import assert from 'node:assert/strict';
import { titolo, anteprima, blocchi, conteggi, cerca, nomeFile, normalizza, dataBreve, etichettaSezione } from './testo.js';

test('il titolo sta in un campo a parte', () => {
  assert.equal(titolo({ titolo: "  Stato d'animo  ", testo: 'prima barra' }), "Stato d'animo");
  assert.equal(titolo({ titolo: '', testo: 'prima barra' }), 'Senza titolo');
  assert.equal(titolo({ testo: 'x' }), 'Senza titolo');
  assert.ok(titolo({ titolo: 'a'.repeat(200) }).endsWith('…'));
});

test("l'anteprima è la prima barra scritta", () => {
  assert.equal(anteprima('\n\nprima barra\nseconda'), 'prima barra');
  assert.equal(anteprima(''), '');
  assert.equal(anteprima('Strofa\nprima barra'), 'prima barra');
});

test('le barre sono tutte le righe scritte, anche la prima', () => {
  const otto = 'una\ndue\ntre\nquattro\n\ncinque\nsei\nsette\notto';
  assert.deepEqual(conteggi(otto), { blocchi: 2, righe: 8 });
  const t = 'uno\ndue\n\n\ntre\nquattro\ncinque\n   \nsei\n';
  assert.deepEqual(blocchi(t), [['uno', 'due'], ['tre', 'quattro', 'cinque'], ['sei']]);
  assert.deepEqual(blocchi(''), []);
  assert.deepEqual(conteggi(t), { blocchi: 3, righe: 6 });
  assert.deepEqual(conteggi(''), { blocchi: 0, righe: 0 });
});

test('le righe-etichetta (Strofa, Ritornello…) non sono barre', () => {
  assert.equal(etichettaSezione('Ritornello'), 'Ritornello');
  assert.equal(etichettaSezione('  strofa 2 '), 'Strofa 2');
  assert.equal(etichettaSezione('[Hook]'), 'Hook');
  assert.equal(etichettaSezione('Intro:'), 'Intro');
  assert.equal(etichettaSezione('Strofa di una vita intera'), null);
  assert.equal(etichettaSezione('ho perso il ritornello'), null);
  const t = 'Strofa 1\nuna\ndue\n\nRitornello\ntre\nquattro';
  assert.deepEqual(conteggi(t), { blocchi: 2, righe: 4 });
});

test('la ricerca ignora maiuscole e accenti', () => {
  const note = [
    { id: 1, titolo: 'Notturno', testo: 'Città di notte\nle luci spente' },
    { id: 2, titolo: 'Altro', testo: 'niente' },
  ];
  assert.equal(normalizza('CITTÀ'), 'citta');
  const r = cerca(note, 'citta');
  assert.equal(r.length, 1);
  assert.equal(r[0].nota.id, 1);
  assert.equal(r[0].riga, 'Città di notte');
  assert.equal(cerca(note, '').length, 2);
});

test('la ricerca trova anche il titolo', () => {
  const note = [{ id: 1, titolo: "Stato d'animo", testo: 'barre' }];
  const r = cerca(note, 'animo');
  assert.equal(r.length, 1);
  assert.equal(r[0].riga, null);
});

test('"-ore" trova le parole che finiscono così', () => {
  const note = [
    { id: 1, titolo: '', testo: 'Ho il cuore spento\nfuori fa rumore' },
    { id: 2, titolo: '', testo: 'ore e ore' },
    { id: 3, titolo: '', testo: 'amori finiti' },
  ];
  const r = cerca(note, '-ore');
  assert.deepEqual(r.map((x) => x.nota.id), [1]);
  assert.equal(r[0].riga, 'Ho il cuore spento');
});

test('il nome file viene dal titolo, senza caratteri vietati', () => {
  assert.equal(nomeFile("Armonia | Stato d'animo"), "Armonia Stato d'animo.txt");
  assert.equal(nomeFile(''), 'Senza titolo.txt');
});

test('data breve', () => {
  const adesso = new Date(2026, 11, 6, 18, 0).getTime();
  assert.equal(dataBreve(new Date(2026, 11, 5, 10, 0).getTime(), adesso), 'ieri');
  assert.match(dataBreve(new Date(2026, 11, 6, 9, 5).getTime(), adesso), /09[:.]05/);
  assert.match(dataBreve(new Date(2026, 10, 3).getTime(), adesso), /3 nov/);
});
