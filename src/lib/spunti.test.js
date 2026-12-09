import test from 'node:test';
import assert from 'node:assert/strict';
import { spuntoDelGiorno } from './spunti.js';

test('lo spunto è uguale per tutto il giorno e cambia il giorno dopo', () => {
  const mattina = spuntoDelGiorno(new Date(2026, 11, 8, 8, 0));
  const sera = spuntoDelGiorno(new Date(2026, 11, 8, 23, 59));
  assert.deepEqual(mattina, sera);
  const giorni = new Set();
  for (let g = 1; g <= 14; g++) giorni.add(JSON.stringify(spuntoDelGiorno(new Date(2026, 11, g))));
  assert.ok(giorni.size > 10);
});

test('"un altro" dà uno spunto diverso nello stesso giorno', () => {
  const d = new Date(2026, 11, 8);
  assert.notDeepEqual(spuntoDelGiorno(d, 0), spuntoDelGiorno(d, 1));
  const s = spuntoDelGiorno(d);
  assert.ok(s.parola && s.tema && s.vincolo);
});
