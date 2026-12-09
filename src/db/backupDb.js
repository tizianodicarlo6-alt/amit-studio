// Backup e ripristino sul database (la parte pura e testata è in src/lib/backup.js).
import { db, conDb } from './db.js';
import { creaBackup, daRipristinare } from '../lib/backup.js';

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
export async function preparaBackup() {
  const [pezzi, idee, beat, righeAudio, meta] = await conDb(() =>
    Promise.all([db.pezzi.toArray(), db.idee.toArray(), db.beat.toArray(), db.audio.toArray(), db.meta.toArray()]),
  );
  const audio = [];
  for (const a of righeAudio) audio.push({ id: a.id, mime: a.mime, base64: await blobInBase64(a.blob) });
  return JSON.stringify(creaBackup({ pezzi, idee, beat, audio, meta }));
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
  }));
  const r = daRipristinare(dati, esistenti);

  await conDb(() =>
    db.transaction('rw', db.pezzi, db.idee, db.beat, db.audio, db.meta, async () => {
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
      for (const p of r.pezzi) await db.pezzi.add({ ...p, beatId: nuovoBeat.get(p.beatId) ?? null });
      if (r.meta.nome) await db.meta.put({ chiave: 'nome', valore: r.meta.nome });
      if (r.meta.giorni) await db.meta.put({ chiave: 'giorni', valore: r.meta.giorni });
    }),
  );
  return r.pezzi.length + r.idee.length + r.beat.length + Object.keys(r.meta).length;
}
