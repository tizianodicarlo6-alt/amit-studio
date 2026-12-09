// Il ponte tra gli strumenti dello Studio (nati nella V2, con nomi inglesi) e il database di Amit Studio.
// track = il pezzo, takes = le take del pezzo.
import { db, conDb } from '../db/db.js';
import { versoTake } from '../lib/studio.js';

export const updateTake = (id, changes) => conDb(() => db.take.update(id, versoTake(changes)));

/** Elimina una take. Il suo file audio si cancella solo se nessun altro pezzo tagliato lo usa ancora. */
export function deleteTake(id) {
  return conDb(() =>
    db.transaction('rw', db.take, db.audio, async () => {
      const t = await db.take.get(id);
      if (!t) return;
      await db.take.delete(id);
      const altre = await db.take.filter((x) => x.audioId === t.audioId).count();
      if (!altre) await db.audio.delete(t.audioId);
    }),
  );
}

/** Taglia una take in due nel punto `at` (secondi dall'inizio della registrazione). Ritorna l'id del secondo pezzo. */
export function splitTake(id, at) {
  return conDb(async () => {
    const t = await db.take.get(id);
    if (!t) return null;
    const ts = t.trimStart ?? 0;
    const te = t.trimEnd ?? t.durata;
    if (at <= ts + 0.05 || at >= te - 0.05) return null;
    return db.transaction('rw', db.take, async () => {
      await db.take.update(id, { trimEnd: at });
      const { id: _vecchio, ...resto } = t;
      // "parte" non cambia quando accorci la take: serve al backup per riconoscerla
      return db.take.add({ ...resto, trimStart: at, trimEnd: te, parte: at });
    });
  });
}

/** Cambia i dati dello Studio del pezzo (struttura, canali, appunti, bpm) senza spostarlo in cima ai Testi. */
export const updateTrack = (pezzoId, changes) => conDb(() => db.pezzi.update(pezzoId, changes));

/** Il provino finito resta nel pezzo (uno solo: quello nuovo sostituisce il vecchio). */
export function salvaProvinoNelPezzo(pezzoId, blob, durata) {
  return conDb(() =>
    db.transaction('rw', db.pezzi, db.audio, async () => {
      const p = await db.pezzi.get(pezzoId);
      const audioId = await db.audio.add({ blob, mime: 'audio/wav' });
      if (p?.provino?.audioId) await db.audio.delete(p.provino.audioId);
      await db.pezzi.update(pezzoId, { provino: { audioId, durata, creato: Date.now() } });
    }),
  );
}
