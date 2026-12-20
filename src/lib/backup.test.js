import test from 'node:test';
import assert from 'node:assert/strict';
import { creaBackup, daRipristinare } from './backup.js';
import { nuovaBozza } from './bozza.js';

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
  assert.equal(b.versione, 6);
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

const take = [
  { id: 5, pezzoId: 1, audioId: 9, ruolo: 'main', offset: 2.5, durata: 30, sr: 48000, modo: 'headphones', inclusa: 1, creata: 80 },
  { id: 6, pezzoId: 2, audioId: 10, ruolo: 'double', offset: 3, durata: 20, sr: 48000, modo: 'speaker', inclusa: 0, creata: 90 },
];
const audioTake = [...audio, { id: 9, mime: 'audio/wav', base64: 'CCCC' }, { id: 10, mime: 'audio/wav', base64: 'DDDD' }];

test('le registrazioni dello Studio entrano nel backup col loro pezzo', () => {
  const b = creaBackup({ pezzi, idee, beat, audio: audioTake, take }, 99);
  assert.equal(b.pezzi[0].vecchioId, 1);
  assert.equal(b.take.length, 2);
  assert.equal(b.take[0].pezzoId, 1);
  assert.equal(b.take[0].audioId, 9);
  assert.equal(b.take[1].inclusa, 0);
});

test('ripristinando, le take seguono il pezzo (nuovo o già nel telefono) e non si duplicano', () => {
  const b = JSON.parse(JSON.stringify(creaBackup({ pezzi, idee, beat, audio: audioTake, take })));
  // sul telefono c'è già il pezzo 1 (con id 77), non il 2
  const r = daRipristinare(b, { pezzi: [{ ...pezzi[0], id: 77 }] });
  assert.equal(r.pezzi.length, 1);
  assert.equal(r.pezzi[0].vecchioId, 2);
  assert.deepEqual(r.pezzoGia, { 1: 77 });
  assert.equal(r.take.length, 2);
  assert.ok(r.audio.some((a) => a.id === 9) && r.audio.some((a) => a.id === 10));
  // se le take ci sono già, niente doppioni
  const r2 = daRipristinare(b, { pezzi: [{ ...pezzi[0], id: 77 }], take: [{ ...take[0], pezzoId: 77 }] });
  assert.equal(r2.take.length, 1);
  assert.equal(r2.take[0].audioId, 10);
});

test('mix e punto di attacco del testo passano nel backup', () => {
  const p = [{ ...pezzi[0], mix: { voce: 1.2, beat: 0.7, fx: 'trap' }, studio: { attacco: 9.6 } }];
  const r = daRipristinare(JSON.parse(JSON.stringify(creaBackup({ pezzi: p }))), {});
  assert.deepEqual(r.pezzi[0].mix, { voce: 1.2, beat: 0.7, fx: 'trap' });
  assert.deepEqual(r.pezzi[0].studio, { attacco: 9.6 });
});

test('i progetti passano nel backup e le tracce restano solo per pezzi noti', () => {
  const progetti = [{ id: 1, nome: 'EP Notturno', tracce: [2, 1, 99], creata: 5, modificata: 6 }];
  const b = JSON.parse(JSON.stringify(creaBackup({ pezzi, progetti })));
  assert.equal(b.progetti[0].nome, 'EP Notturno');
  const r = daRipristinare(b, {});
  assert.deepEqual(r.progetti[0].tracce, [2, 1]);
  const di = daRipristinare(b, { progetti: [{ nome: 'EP Notturno', creata: 5 }] });
  assert.equal(di.progetti.length, 0);
});

test('lo Studio completo passa nel backup: tagli, pitch, appunti, bpm e provino', () => {
  const p = [{ ...pezzi[0], studioNotes: { intent: 'Calma', text: 'respira' }, bpm: 92, provino: { audioId: 4, durata: 60, creato: 1 } }];
  const take = [
    { pezzoId: 1, audioId: 3, ruolo: 'main', offset: 1, durata: 10, sr: 48000, creata: 5, trimEnd: 4, pitch: 2, gainDb: -1 },
    { pezzoId: 1, audioId: 3, ruolo: 'main', offset: 1, durata: 10, sr: 48000, creata: 5, trimStart: 4 },
  ];
  const b = JSON.parse(JSON.stringify(creaBackup({ pezzi: p, take, audio })));
  const r = daRipristinare(b, {});
  assert.equal(r.take.length, 2); // i due pezzi di una take tagliata restano due
  assert.equal(r.take[0].pitch, 2);
  assert.equal(r.take[1].trimStart, 4);
  assert.deepEqual(r.pezzi[0].studioNotes, { intent: 'Calma', text: 'respira' });
  assert.equal(r.pezzi[0].bpm, 92);
  assert.equal(r.pezzi[0].provino.audioId, 4);
  assert.ok(r.audio.some((a) => a.id === 4)); // il file del provino viaggia col backup
});

test('le bozze di beat passano nel backup, riparate, e non si doppiano', () => {
  const bozze = [{ id: 3, titolo: 'Idea notte', bpm: 92, swing: 30, passi: { kick: [1, 0, 0, 1], hat: [2] }, creata: 80, modificata: 81 }];
  const b = JSON.parse(JSON.stringify(creaBackup({ pezzi, bozze })));
  assert.equal(b.bozze[0].titolo, 'Idea notte');
  assert.equal(b.bozze[0].id, undefined);
  const r = daRipristinare(b, {});
  assert.equal(r.bozze.length, 1);
  assert.equal(r.bozze[0].bpm, 92);
  assert.equal(r.bozze[0].passi.kick.length, 16);
  assert.equal(r.bozze[0].passi.hat[0], 2);
  assert.deepEqual(r.bozze[0].passi.snare, Array(16).fill(0));
  assert.equal(daRipristinare(b, { bozze: [{ titolo: 'Idea notte', creata: 80 }] }).bozze.length, 0);
  assert.deepEqual(daRipristinare(JSON.parse(JSON.stringify(creaBackup({ pezzi }))), {}).bozze, []);
});

test('accordi e 808 delle bozze passano nel backup', () => {
  const basso = Array(64).fill(null);
  basso[0] = 2;
  const bozze = [{ titolo: 'Con 808', bpm: 140, swing: 0, passi: {}, tonalita: 'Cm', strumento: 'piano', accordi: [0, 5, 2, 6], basso, melodia: [null, null, null, null, null, 9], mix: { accordi: 30 }, creata: 1, modificata: 2 }];
  const r = daRipristinare(JSON.parse(JSON.stringify(creaBackup({ pezzi, bozze }))), {});
  assert.equal(r.bozze[0].tonalita, 'Cm');
  assert.equal(r.bozze[0].strumento, 'piano');
  assert.deepEqual(r.bozze[0].accordi, [0, 5, 2, 6]);
  assert.equal(r.bozze[0].basso[0], 2);
  assert.equal(r.bozze[0].melodia[5], 9);
  assert.equal(r.bozze[0].mix.accordi, 30);
});

test('sample e suoni propri dei pad delle bozze passano nel backup con il loro audio', () => {
  const bozza = { ...nuovaBozza(5), sample: { audioId: 3, nome: 'Piano', battute: 2, semitoni: -2 }, suoniPad: { kick: { audioId: 4, nome: 'Cassa mia' } } };
  const file = creaBackup({ bozze: [bozza], audio: [{ id: 3, mime: 'audio/wav', base64: 'AA' }, { id: 4, mime: 'audio/wav', base64: 'BB' }, { id: 5, mime: 'audio/wav', base64: 'CC' }] });
  const r = daRipristinare(JSON.parse(JSON.stringify(file)), {});
  assert.deepEqual(r.bozze[0].sample, { audioId: 3, nome: 'Piano', battute: 2, semitoni: -2, bpmOrigine: null });
  assert.deepEqual(r.bozze[0].suoniPad, { kick: { audioId: 4, nome: 'Cassa mia' } });
  assert.deepEqual(r.audio.map((a) => a.id).sort(), [3, 4], 'l\'audio che nessuno usa resta fuori');
});

test('ripristinando di nuovo, l\'audio delle bozze già nel telefono non si rimette', () => {
  const bozza = { ...nuovaBozza(6), sample: { audioId: 3, nome: 'Piano', battute: 2, semitoni: 0 } };
  const file = JSON.parse(JSON.stringify(creaBackup({ bozze: [bozza], audio: [{ id: 3, mime: 'audio/wav', base64: 'AA' }] })));
  const r = daRipristinare(file, { bozze: [bozza] });
  assert.equal(r.bozze.length, 0);
  assert.equal(r.audio.length, 0);
});
