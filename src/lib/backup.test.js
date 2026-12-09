import test from 'node:test';
import assert from 'node:assert/strict';
import { creaBackup, daRipristinare } from './backup.js';

const pezzi = [
  { id: 1, titolo: 'Primo', testo: 'uno', finito: 0, beatId: 7, creata: 10, modificata: 20 },
  { id: 2, titolo: '', testo: 'due', finito: 1, beatId: null, creata: 30, modificata: 40 },
];
const idee = [
  { id: 1, tipo: 'testo', testo: 'una frase', audioId: null, durata: 0, creata: 50 },
  { id: 2, tipo: 'vocale', testo: '', audioId: 3, durata: 4.2, creata: 60 },
];
const beat = [{ id: 7, titolo: 'Notte', produttore: 'X', audioId: 4, bpm: 140, tonalita: '8A', durata: 120, creata: 70 }];
const audio = [
  { id: 3, mime: 'audio/mp4', base64: 'AAAA' },
  { id: 4, mime: 'audio/mpeg', base64: 'BBBB' },
];

test('il backup contiene pezzi, idee, beat e audio, senza gli id dei pezzi', () => {
  const b = creaBackup({ pezzi, idee, beat, audio }, 99);
  assert.equal(b.app, 'amit-studio');
  assert.equal(b.versione, 3);
  assert.equal(b.pezzi.length, 2);
  assert.equal(b.pezzi[0].id, undefined);
  assert.equal(b.pezzi[0].titolo, 'Primo');
  assert.equal(b.pezzi[1].finito, true);
  assert.equal(b.beat[0].vecchioId, 7);
  assert.equal(b.audio.length, 2);
});

test('il ripristino non duplica quello che c’è già', () => {
  const b = JSON.parse(JSON.stringify(creaBackup({ pezzi, idee, beat, audio })));
  const r = daRipristinare(b, { pezzi, idee, beat });
  assert.equal(r.pezzi.length + r.idee.length + r.beat.length + r.audio.length, 0);
  const nuovi = daRipristinare(b, { pezzi: [pezzi[0]] });
  assert.equal(nuovi.pezzi.length, 1);
  assert.equal(nuovi.pezzi[0].testo, 'due');
  assert.equal(nuovi.pezzi[0].finito, 1);
  assert.equal(nuovi.idee.length, 2);
  assert.equal(nuovi.beat.length, 1);
  assert.equal(nuovi.audio.length, 2);
});

test('un backup vecchio (solo note) diventa pezzi', () => {
  const vecchio = { app: 'amit-studio', versione: 1, note: [{ testo: 'barre', finita: true, creata: 5, modificata: 6 }] };
  const r = daRipristinare(vecchio, {});
  assert.equal(r.pezzi.length, 1);
  assert.equal(r.pezzi[0].titolo, '');
  assert.equal(r.pezzi[0].finito, 1);
  assert.equal(r.idee.length, 0);
});

test('un file sbagliato dà un errore chiaro', () => {
  assert.throws(() => daRipristinare({ ciao: 1 }, {}), /non è un backup/);
  assert.throws(() => daRipristinare({ app: 'amit-studio' }, {}), /non è un backup/);
});

test('se il beat c’è già, i pezzi ripristinati restano collegati al beat del telefono', () => {
  const b = creaBackup({ pezzi, idee, beat, audio }, 99);
  const giaNelTelefono = [{ id: 42, titolo: 'Notte', creata: 70 }];
  const r = daRipristinare(b, { beat: giaNelTelefono });
  assert.equal(r.beat.length, 0);
  assert.deepEqual(r.beatGia, { 7: 42 });
  assert.equal(r.pezzi.find((p) => p.titolo === 'Primo').beatId, 7);
});

test('nome d’artista e giorni del diario sono nel backup e si uniscono a quelli del telefono', () => {
  const meta = [
    { chiave: 'nome', valore: 'Kraken' },
    { chiave: 'giorni', valore: ['2026-12-01', '2026-12-02'] },
    { chiave: 'ping', valore: 1 },
  ];
  const b = creaBackup({ pezzi, meta }, 99);
  assert.deepEqual(b.meta, { nome: 'Kraken', giorni: ['2026-12-01', '2026-12-02'] });

  const vuoto = daRipristinare(b, { meta: [] });
  assert.deepEqual(vuoto.meta, { nome: 'Kraken', giorni: ['2026-12-01', '2026-12-02'] });

  const pieno = daRipristinare(b, { meta: [{ chiave: 'nome', valore: 'Altro' }, { chiave: 'giorni', valore: ['2026-12-02', '2026-12-09'] }] });
  assert.equal(pieno.meta.nome, undefined); // il nome sul telefono non si tocca
  assert.deepEqual(pieno.meta.giorni, ['2026-12-01', '2026-12-02', '2026-12-09']);
});
