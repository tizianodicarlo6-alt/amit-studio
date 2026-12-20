import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPI,
  STRUTTURA_RAP,
  MISURE,
  nuovaParte,
  strutturaRap,
  normalizzaStruttura,
  battuteTotali,
  parteAlla,
  nomiParti,
  durataBrano,
  duplicaParte,
  spostaParte,
  togliParte,
  passoNelBrano,
} from './struttura.js';

test('struttura rap: Intro 4, Rit 8, Strofa 16, Rit 8, Strofa 16, Rit 8, Outro 4 = 64 battute', () => {
  const s = strutturaRap();
  assert.deepEqual(
    s.map((p) => p.tipo),
    STRUTTURA_RAP,
  );
  assert.deepEqual(
    s.map((p) => p.battute),
    [4, 8, 16, 8, 16, 8, 4],
  );
  assert.equal(battuteTotali(s), 64);
  assert.equal(new Set(s.map((p) => p.id)).size, s.length, 'id tutti diversi');
});

test('nell\'intro niente batteria, nel ritornello suona tutto', () => {
  const intro = nuovaParte('intro');
  assert.equal(intro.suona.batteria, false);
  assert.equal(intro.suona.accordi, true);
  const rit = nuovaParte('rit');
  assert.deepEqual(rit.suona, { batteria: true, accordi: true, basso: true, melodia: true, sample: true });
});

test('ogni tipo ha battute tra le misure possibili, multiple del giro di 4', () => {
  for (const t of TIPI) assert.ok(MISURE.includes(t.battute), t.id);
  for (const m of MISURE) assert.equal(m % 4, 0);
});

test('normalizza: ripara tipi sconosciuti, battute strane, interruttori mancanti', () => {
  const s = normalizzaStruttura([{ tipo: 'boh', battute: 7 }, { id: 'x', tipo: 'strofa', battute: 16, suona: { batteria: false } }, null, 'a']);
  assert.equal(s.length, 2);
  assert.equal(s[0].tipo, 'strofa');
  assert.equal(s[0].battute, 16);
  assert.equal(s[1].id, 'x');
  assert.equal(s[1].suona.batteria, false);
  assert.equal(s[1].suona.basso, true, 'quello che manca prende il valore del tipo');
  assert.deepEqual(normalizzaStruttura(undefined), []);
  assert.ok(normalizzaStruttura([{ tipo: 'rit', battute: 5000 }])[0].battute <= 32);
});

test('quale parte suona alla battuta tal dei tali', () => {
  const s = strutturaRap();
  assert.equal(parteAlla(s, 0).indice, 0); // intro
  assert.equal(parteAlla(s, 3).indice, 0);
  assert.equal(parteAlla(s, 4).indice, 1); // primo rit
  assert.equal(parteAlla(s, 4).inizio, 4);
  assert.equal(parteAlla(s, 12).indice, 2); // prima strofa
  assert.equal(parteAlla(s, 63).indice, 6); // outro
  assert.equal(parteAlla(s, 64), null);
  assert.equal(parteAlla([], 0), null);
});

test('nomi: le parti ripetute si numerano', () => {
  assert.deepEqual(nomiParti(strutturaRap()), ['Intro', 'Ritornello 1', 'Strofa 1', 'Ritornello 2', 'Strofa 2', 'Ritornello 3', 'Outro']);
  assert.deepEqual(nomiParti([nuovaParte('strofa')]), ['Strofa']);
});

test('durata del brano: 64 battute a 140 BPM sono circa 1:50', () => {
  assert.ok(Math.abs(durataBrano(strutturaRap(), 140) - (64 * 4 * 60) / 140) < 1e-9);
});

test('duplica, sposta, togli', () => {
  const s = strutturaRap();
  const d = duplicaParte(s, 2);
  assert.equal(d.length, 8);
  assert.equal(d[3].tipo, 'strofa');
  assert.notEqual(d[3].id, d[2].id);
  d[3].suona.batteria = false;
  assert.equal(d[2].suona.batteria, true, 'la copia non tocca l\'originale');
  assert.deepEqual(spostaParte(s, 0, -1), s, 'la prima non sale');
  assert.equal(spostaParte(s, 0, 1)[1].tipo, 'intro');
  assert.equal(spostaParte(s, 6, 1), s);
  assert.equal(togliParte(s, 0).length, 6);
  assert.equal(togliParte(s, 0)[0].tipo, 'rit');
});

test('passo nel brano: ogni parte riparte dalla prima battuta del giro', () => {
  const s = strutturaRap();
  // passo 0 = intro, giro 0, suonano accordi e melodia
  let p = passoNelBrano(s, 0);
  assert.equal(p.giro, 0);
  assert.equal(p.indice, 0);
  // battuta 4 = inizio rit: il giro riparte da 0
  p = passoNelBrano(s, 4 * 16);
  assert.equal(p.giro, 0);
  assert.equal(p.indice, 1);
  // battuta 9 = rit, sesta battuta → battuta 1 del giro, passo 5
  p = passoNelBrano(s, 9 * 16 + 5);
  assert.equal(p.giro, 1 * 16 + 5);
  assert.equal(p.nellaParte, 5, 'sesta battuta del ritornello (per il sample)');
  // dopo la fine ricomincia (il brano gira in tondo)
  p = passoNelBrano(s, 64 * 16 + 3);
  assert.equal(p.indice, 0);
  assert.equal(p.giro, 3);
  assert.equal(p.suona.batteria, false);
});

test('tetto di 128 battute: le parti in più si tolgono, ciSta lo dice', async () => {
  const { MAX_BATTUTE, ciSta } = await import('./struttura.js');
  const tante = Array.from({ length: 10 }, () => ({ tipo: 'strofa', battute: 16 }));
  const s = normalizzaStruttura(tante);
  assert.equal(battuteTotali(s), MAX_BATTUTE);
  assert.equal(ciSta(s, 4), false);
  assert.equal(ciSta(strutturaRap(), 64), true);
  assert.equal(ciSta(strutturaRap(), 68), false);
});
