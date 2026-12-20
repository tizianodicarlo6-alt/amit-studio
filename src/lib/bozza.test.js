import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSI,
  SUONI,
  nuovaBozza,
  normalizzaBozza,
  cambiaPasso,
  mettiColpo,
  durataPasso,
  durataLoop,
  tempoPasso,
  passoDaTempo,
  colpiDelPasso,
  GROOVE,
  ORDINE_GROOVE,
  applicaGroove,
  conStoria,
  registra,
  annulla,
  vuota,
} from './bozza.js';

test('una bozza nuova ha 6 suoni da 16 passi spenti, 140 BPM e niente swing', () => {
  const b = nuovaBozza(1000);
  assert.equal(PASSI, 16);
  assert.deepEqual(SUONI.map((s) => s.id), ['kick', 'snare', 'clap', 'hat', 'ohat', 'perc']);
  assert.equal(b.bpm, 140);
  assert.equal(b.swing, 0);
  assert.equal(b.creata, 1000);
  for (const s of SUONI) assert.deepEqual(b.passi[s.id], Array(16).fill(0));
  assert.ok(vuota(b));
});

test('normalizza ripara bozze incomplete o rovinate', () => {
  const b = normalizzaBozza({ bpm: 500, swing: -3, passi: { kick: [1, 0, 1] } });
  assert.equal(b.bpm, 200);
  assert.equal(b.swing, 0);
  assert.equal(b.passi.kick.length, 16);
  assert.deepEqual(b.passi.kick.slice(0, 4), [1, 0, 1, 0]);
  assert.deepEqual(b.passi.snare, Array(16).fill(0));
  assert.equal(normalizzaBozza({ bpm: 20 }).bpm, 50);
  assert.equal(normalizzaBozza({ bpm: 'x' }).bpm, 140);
});

test('toccare un passo lo accende, ritoccarlo lo spegne (anche un rullo), senza cambiare l\'originale', () => {
  const p = nuovaBozza().passi;
  const p1 = cambiaPasso(p, 'kick', 0);
  assert.equal(p1.kick[0], 1);
  assert.equal(p.kick[0], 0);
  assert.equal(cambiaPasso(p1, 'kick', 0).kick[0], 0);
  const rullo = { ...p, hat: p.hat.map((v, i) => (i === 3 ? 3 : v)) };
  assert.equal(cambiaPasso(rullo, 'hat', 3).hat[3], 0);
});

test('un colpo registrato accende il passo ma non lo spegne né toglie un rullo', () => {
  const p = cambiaPasso(nuovaBozza().passi, 'snare', 4);
  assert.equal(mettiColpo(p, 'snare', 4), p);
  assert.equal(mettiColpo(p, 'snare', 8).snare[8], 1);
  const rullo = { ...p, hat: p.hat.map((v, i) => (i === 3 ? 3 : v)) };
  assert.equal(mettiColpo(rullo, 'hat', 3).hat[3], 3);
});

test('durate a 120 BPM: un passo è un sedicesimo, il loop una battuta', () => {
  assert.equal(durataPasso(120), 0.125);
  assert.equal(durataLoop(120), 2);
});

test('lo swing sposta in avanti solo i passi dispari', () => {
  assert.equal(tempoPasso(0, 120, 50), 0);
  assert.equal(tempoPasso(2, 120, 50), 0.25);
  assert.equal(tempoPasso(1, 120, 0), 0.125);
  assert.equal(tempoPasso(1, 120, 50), 0.125 + 0.03125);
});

test('un colpo dal vivo finisce sul passo più vicino, anche col loop che riparte', () => {
  // 120 BPM: passo = 0,125 s, loop = 2 s
  assert.equal(passoDaTempo(0.01, 120, 0), 0);
  assert.equal(passoDaTempo(0.13, 120, 0), 1);
  assert.equal(passoDaTempo(0.18, 120, 0), 1);
  assert.equal(passoDaTempo(0.19, 120, 0), 2);
  assert.equal(passoDaTempo(1.97, 120, 0), 0); // quasi fine giro → primo passo
  assert.equal(passoDaTempo(2.13, 120, 0), 1); // secondo giro
  assert.equal(passoDaTempo(-0.01, 120, 0), 0);
  // con lo swing il passo 1 è a 0,156: un colpo a 0,15 va lì, non al 2
  assert.equal(passoDaTempo(0.15, 120, 50), 1);
  assert.equal(passoDaTempo(0.22, 120, 50), 2);
});

test('un rullo suona più colpi dentro lo stesso passo', () => {
  assert.deepEqual(colpiDelPasso(0, 5, 120, 0), []);
  assert.deepEqual(colpiDelPasso(1, 2, 120, 0), [0.25]);
  const tre = colpiDelPasso(3, 2, 120, 0);
  assert.equal(tre.length, 3);
  assert.equal(tre[0], 0.25);
  assert.ok(Math.abs(tre[1] - (0.25 + 0.125 / 3)) < 1e-9);
});

test('i groove pronti hanno BPM, swing e 16 passi per ogni suono', () => {
  assert.deepEqual(ORDINE_GROOVE, ['trap', 'drill', 'boombap', 'rnb', 'lofi']);
  for (const id of ORDINE_GROOVE) {
    const g = applicaGroove(id);
    assert.ok(GROOVE[id].nome);
    assert.ok(g.bpm >= 50 && g.bpm <= 200);
    for (const s of SUONI) assert.equal(g.passi[s.id].length, 16);
  }
  const trap = applicaGroove('trap');
  assert.equal(trap.bpm, 140);
  assert.equal(trap.passi.kick[0], 1);
  assert.equal(trap.passi.hat[15], 4);
  assert.equal(applicaGroove('boombap').swing, 30);
});

test('annulla torna indietro passo per passo, e non oltre l\'inizio', () => {
  let s = conStoria('a');
  s = registra(s, 'b');
  s = registra(s, 'c');
  assert.equal(s.presente, 'c');
  s = annulla(s);
  assert.equal(s.presente, 'b');
  s = annulla(s);
  assert.equal(s.presente, 'a');
  assert.equal(annulla(s), s);
  assert.equal(registra(s, 'a'), s); // niente cambiato: niente storia
});

test('la storia tiene al massimo 50 passi indietro', () => {
  let s = conStoria(0);
  for (let i = 1; i <= 80; i++) s = registra(s, i);
  assert.equal(s.passato.length, 50);
  assert.equal(s.passato[0], 30);
});
