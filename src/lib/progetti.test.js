import test from 'node:test';
import assert from 'node:assert/strict';
import { statoTraccia, riepilogo, sposta, pezziFuori } from './progetti.js';

test('lo stato di una traccia dice a che punto è il pezzo', () => {
  assert.equal(statoTraccia({ testo: '', beatId: null }, 0), 'vuota');
  assert.equal(statoTraccia({ testo: 'barra', beatId: null }, 0), 'testo');
  assert.equal(statoTraccia({ testo: 'barra', beatId: 3 }, 0), 'beat');
  assert.equal(statoTraccia({ testo: 'barra', beatId: 3 }, 2), 'registrata');
  assert.equal(statoTraccia({ testo: 'barra', beatId: 3, finito: 1 }, 2), 'finita');
  assert.equal(statoTraccia(undefined, 0), 'mancante');
});

test('il riepilogo conta tracce, registrate e finite', () => {
  assert.deepEqual(riepilogo(['testo', 'registrata', 'finita', 'beat']), { tracce: 4, registrate: 2, finite: 1 });
});

test('sposta una traccia in su o in giù senza uscire dalla lista', () => {
  assert.deepEqual(sposta([1, 2, 3], 2, -1), [1, 3, 2]);
  assert.deepEqual(sposta([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(sposta([1, 2, 3], 2, 1), [1, 2, 3]);
});

test('i pezzi da aggiungere sono quelli non ancora nel progetto', () => {
  const pezzi = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(pezziFuori(pezzi, [2]).map((p) => p.id), [1, 3]);
});
