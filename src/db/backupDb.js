// Backup e ripristino sul database (la parte pura e testata è in src/lib/backup.js).
import { db, conDb } from './db.js';
import { creaBackup, daRipristinare } from '../lib/backup.js';
import { rimappaAudio } from '../lib/sample.js';

function blobInBase64(blob) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => ko(r.error);
    r.readAsDataURL(blob);
  });
}

function base64InBlob(base64, mime) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Prepara il file del backup. Va fatto PRIMA del tocco su "Condividi":
 * su iPhone la condivisione deve partire subito dopo il tocco, senza attese.
 */
// leggero = solo testi, idee scritte, nome e diario: un file piccolo che parte sempre, anche con tanti beat.
export async function preparaBackup({ leggero = false } = {}) {
  const [pezzi, idee, beat, meta, take, progetti, bozze] = await conDb(() =>
    Promise.all([db.pezzi.toArray(), db.idee.toArray(), db.beat.toArray(), db.meta.toArray(), db.take.toArray(), db.progetti.toArray(), db.bozze.toArray()]),
  );
  if (leggero) {
    return JSON.stringify(creaBackup({ pezzi, idee: idee.filter((i) => i.tipo === 'testo'), meta, progetti, bozze }));
  }
  const audio = [];
  // un file audio alla volta, così la memoria del telefono non si riempie tutta insieme
  for (const id of await conDb(() => db.audio.toCollection().primaryKeys())) {
    const a = await conDb(() => db.audio.get(id));
    if (a?.blob) audio.push({ id: a.id, mime: a.mime, base64: await blobInBase64(a.blob) });
  }
  return JSON.stringify(creaBackup({ pezzi, idee, beat, audio, meta, take, progetti, bozze }));
}

/** Ripristina un backup: aggiunge solo quello che manca. Ritorna quante cose ha aggiunto. */
export async function ripristinaBackup(testoFile) {
  let dati;
  try {
    dati = JSON.parse(testoFile);
  } catch {
    throw new Error('Questo file non è un backup di Amit Studio.');
  }
  const esistenti = await conDb(async () => ({
    pezzi: await db.pezzi.toArray(),
    idee: await db.idee.toArray(),
    beat: await db.beat.toArray(),
    meta: await db.meta.toArray(),
    take: await db.take.toArray(),
    progetti: await db.progetti.toArray(),
    bozze: await db.bozze.toArray(),
  }));
  const r = daRipristinare(dati, esistenti);

  await conDb(() =>
    db.transaction('rw', [db.pezzi, db.idee, db.beat, db.audio, db.meta, db.take, db.progetti, db.bozze], async () => {
      const nuovoAudio = new Map();
      for (const a of r.audio) nuovoAudio.set(a.id, await db.audio.add({ blob: base64InBlob(a.base64, a.mime), mime: a.mime }));
      const nuovoBeat = new Map(Object.entries(r.beatGia).map(([v, id]) => [Number(v), id]));
      for (const b of r.beat) {
        const { vecchioId, ...resto } = b;
        const audioId = nuovoAudio.get(b.audioId);
        if (audioId == null) continue;
        nuovoBeat.set(vecchioId, await db.beat.add({ ...resto, audioId }));
      }
      for (const i of r.idee) {
        if (i.tipo === 'vocale' && !nuovoAudio.has(i.audioId)) continue;
        await db.idee.add({ ...i, audioId: i.audioId != null ? nuovoAudio.get(i.audioId) : null });
      }
      const nuovoPezzo = new Map(Object.entries(r.pezzoGia).map(([v, id]) => [Number(v), id]));
      for (const p of r.pezzi) {
        const { vecchioId, ...resto } = p;
        const provinoAudio = resto.provino ? nuovoAudio.get(resto.provino.audioId) : null;
        if (resto.provino) {
          if (provinoAudio != null) resto.provino = { ...resto.provino, audioId: provinoAudio };
          else delete resto.provino;
        }
        const id = await db.pezzi.add({ ...resto, beatId: nuovoBeat.get(p.beatId) ?? null });
        if (vecchioId != null) nuovoPezzo.set(vecchioId, id);
      }
      for (const t of r.take) {
        const audioId = nuovoAudio.get(t.audioId);
        const pezzoId = nuovoPezzo.get(t.pezzoId);
        if (audioId == null || pezzoId == null) continue;
        await db.take.add({ ...t, audioId, pezzoId });
      }
      for (const p of r.progetti) {
        await db.progetti.add({ ...p, tracce: p.tracce.map((v) => nuovoPezzo.get(v)).filter((id) => id != null) });
      }
      for (const b of r.bozze) await db.bozze.add(rimappaAudio(b, nuovoAudio)); // sample e suoni dei pad coi nuovi id
      if (r.meta.nome) await db.meta.put({ chiave: 'nome', valore: r.meta.nome });
      if (r.meta.giorni) await db.meta.put({ chiave: 'giorni', valore: r.meta.giorni });
    }),
  );
  return r.pezzi.length + r.idee.length + r.beat.length + r.take.length + r.progetti.length + r.bozze.length + Object.keys(r.meta).length;
}
