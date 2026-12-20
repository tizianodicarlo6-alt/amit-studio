// Database sul telefono (IndexedDB tramite Dexie).
// Se cambi lo schema: aggiungi una nuova db.version(n), non modificare quelle vecchie.
import Dexie from 'dexie';
import { normalizzaBozza, vuota } from '../lib/bozza.js';
import { audioDellaBozza } from '../lib/sample.js';

export const db = new Dexie('amit-studio');

db.version(1).stores({
  // finita: 0 = nelle Note, 1 = nei Testi finiti (numero perché IndexedDB non indicizza i booleani)
  note: '++id, finita, modificata',
});

// Versione 2: il titolo diventa un campo a parte. Le note vecchie restano intatte, con il titolo vuoto.
db.version(2)
  .stores({ note: '++id, finita, modificata' })
  .upgrade((tx) =>
    tx
      .table('note')
      .toCollection()
      .modify((n) => {
        if (typeof n.titolo !== 'string') n.titolo = '';
      }),
  );

// Versione 3: il laboratorio.
// - pezzi: { titolo, testo, finito 0/1, beatId, creata, modificata }
// - idee: { tipo 'testo'|'vocale', testo, audioId, durata, creata }
// - audio: { blob, mime } (vocali e file dei beat)
// - beat: { titolo, produttore, audioId, bpm, tonalita, durata, creata }
// - meta: { chiave, valore } (es. giorni in cui hai scritto)
// Le note della versione 2 diventano pezzi (la tabella note resta, per sicurezza, ma non si usa più).
db.version(3)
  .stores({
    note: '++id, finita, modificata',
    pezzi: '++id, finito, modificata',
    idee: '++id, creata',
    audio: '++id',
    beat: '++id, creata',
    meta: 'chiave',
  })
  .upgrade(async (tx) => {
    const vecchie = await tx.table('note').toArray();
    if (!vecchie.length) return;
    await tx.table('pezzi').bulkAdd(
      vecchie.map((n) => ({
        titolo: n.titolo || '',
        testo: n.testo || '',
        finito: n.finita ? 1 : 0,
        beatId: null,
        creata: n.creata || Date.now(),
        modificata: n.modificata || n.creata || Date.now(),
      })),
    );
  });

// Versione 4: lo Studio. Ogni take è una registrazione sul beat di un pezzo.
// - take: { pezzoId, audioId (WAV), ruolo 'main'|'double'|'adlib', offset (secondo del beat del 1° campione),
//           durata, sr, modo 'headphones'|'speaker', inclusa 0/1, creata }
// - pezzi.mix (facoltativo): { voce, beat, fx } (volume voce, volume beat, effetto)
db.version(4).stores({
  note: '++id, finita, modificata',
  pezzi: '++id, finito, modificata',
  idee: '++id, creata',
  audio: '++id',
  beat: '++id, creata',
  meta: 'chiave',
  take: '++id, pezzoId, creata',
});

// Versione 5: i progetti (EP, album, mixtape).
// - progetti: { nome, tracce: [id dei pezzi in ordine], creata, modificata }
db.version(5).stores({
  note: '++id, finita, modificata',
  pezzi: '++id, finito, modificata',
  idee: '++id, creata',
  audio: '++id',
  beat: '++id, creata',
  meta: 'chiave',
  take: '++id, pezzoId, creata',
  progetti: '++id, modificata',
});

// Versione 6: le bozze di beat (pad e griglia, stanza Beat).
// - bozze: { titolo, bpm, swing (0-60), passi: { kick: [16 valori 0-4], ... }, creata, modificata } (vedi src/lib/bozza.js)
db.version(6).stores({
  note: '++id, finita, modificata',
  pezzi: '++id, finito, modificata',
  idee: '++id, creata',
  audio: '++id',
  beat: '++id, creata',
  meta: 'chiave',
  take: '++id, pezzoId, creata',
  progetti: '++id, modificata',
  bozze: '++id, modificata',
});

// ---------- Ricollegamento automatico (dalla V2) ----------
// Safari su iPhone a volte "stacca" il database (quando chiede il microfono o quando l'app torna dal
// background). In quel caso lo riapriamo e riproviamo una volta.
const RECUPERABILI = /UnknownError|InvalidStateError|DatabaseClosedError|TransactionInactiveError|AbortError/;
export const recuperabile = (e) =>
  RECUPERABILI.test(e?.name || '') || /cursor|connection|server lost|closed/i.test(e?.message || '');

let riapertura = null;
function riapri() {
  if (!riapertura) {
    riapertura = (async () => {
      try {
        db.close({ disableAutoOpen: false });
      } catch {
        /* ignorato */
      }
      await db.open();
    })().finally(() => {
      riapertura = null;
    });
  }
  return riapertura;
}

export async function conDb(fn) {
  try {
    return await fn();
  } catch (e) {
    if (!recuperabile(e)) throw e;
    await riapri();
    return fn();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') conDb(() => db.meta.get('ping')).catch(() => {});
  });
}

// ---------- Pezzi ----------
export async function nuovoPezzo(dati = {}) {
  const adesso = Date.now();
  return conDb(() =>
    db.pezzi.add({ titolo: '', testo: '', finito: 0, beatId: null, creata: adesso, modificata: adesso, ...dati }),
  );
}

/** Salva titolo e testo insieme, e segna oggi come giorno in cui hai scritto. */
export function salvaPezzo(id, { titolo, testo }) {
  segnaGiornoScritto();
  return conDb(() => db.pezzi.update(id, { titolo, testo, modificata: Date.now() }));
}

export function aggiornaPezzo(id, cambi) {
  return conDb(() => db.pezzi.update(id, { ...cambi, modificata: Date.now() }));
}

/** Elimina il pezzo e le sue registrazioni dello Studio. */
export function eliminaPezzo(id) {
  return conDb(() =>
    db.transaction('rw', [db.pezzi, db.take, db.audio, db.progetti], async () => {
      const take = await db.take.where('pezzoId').equals(id).toArray();
      await db.progetti.toCollection().modify((p) => {
        p.tracce = (p.tracce || []).filter((t) => t !== id);
      });
      await db.audio.bulkDelete(take.map((t) => t.audioId));
      const p = await db.pezzi.get(id);
      if (p?.provino?.audioId) await db.audio.delete(p.provino.audioId);
      await db.take.bulkDelete(take.map((t) => t.id));
      await db.pezzi.delete(id);
    }),
  );
}

// ---------- Progetti ----------
export async function nuovoProgetto(nome) {
  const adesso = Date.now();
  return conDb(() => db.progetti.add({ nome: nome || '', tracce: [], creata: adesso, modificata: adesso }));
}
export function aggiornaProgetto(id, cambi) {
  return conDb(() => db.progetti.update(id, { ...cambi, modificata: Date.now() }));
}
export function eliminaProgetto(id) {
  return conDb(() => db.progetti.delete(id)); // i pezzi restano nei Testi
}

/** Toglie i pezzi rimasti vuoti (si tocca "+" e si torna indietro senza scrivere). */
export function eliminaPezziVuoti() {
  return conDb(async () => {
    const conTake = new Set((await db.take.toArray()).map((t) => t.pezzoId));
    for (const p of await db.progetti.toArray()) for (const t of p.tracce || []) conTake.add(t);
    const vuoti = (await db.pezzi.toArray()).filter((n) => !(n.testo || '').trim() && !(n.titolo || '').trim() && !n.beatId && !conTake.has(n.id));
    if (vuoti.length) await db.pezzi.bulkDelete(vuoti.map((n) => n.id));
    return vuoti.length;
  });
}

// ---------- Bozze di beat ----------
export function nuovaBozzaDb(dati) {
  return conDb(() => db.bozze.add(dati));
}
export function aggiornaBozza(id, cambi) {
  return conDb(() => db.bozze.update(id, { ...cambi, modificata: Date.now() }));
}
export function eliminaBozza(id) {
  return conDb(() =>
    db.transaction('rw', db.bozze, db.audio, async () => {
      const b = await db.bozze.get(id);
      await db.bozze.delete(id);
      if (b) await db.audio.bulkDelete(audioDellaBozza(b)); // sample e suoni propri dei pad
    }),
  );
}
/** Un file audio per la bozza (sample o suono di un pad). kind 'sample': si può togliere se nessuna bozza lo usa più. */
export function nuovoAudioSample(blob, mime) {
  return conDb(() => db.audio.add({ blob, mime: mime || blob.type || 'audio/wav', kind: 'sample' }));
}
/**
 * Uscendo da una bozza: dei file usati lì (candidati) toglie quelli che nessuna bozza usa più
 * (sample sostituiti o tolti; finché resti nella bozza l'Annulla li ritrova).
 */
export async function pulisciSampleOrfani(candidati) {
  if (!candidati.length) return;
  const bozze = await conDb(() => db.bozze.toArray());
  const usati = new Set(bozze.flatMap(audioDellaBozza));
  const orfani = candidati.filter((id) => !usati.has(id));
  if (orfani.length) await conDb(() => db.audio.bulkDelete(orfani));
}
// ---------- Letture senza cursore ----------
// Safari su iPhone a volte non riesce più ad aprire un cursore ("UnknownError: Unable to open cursor", 20/12/2026):
// orderBy, where e filter usano il cursore e l'app restava nera. Si legge tutta la tabella (getAll) e si ordina qui.
/** Tutte le righe di una tabella, ordinate per un campo (la più recente per prima se giu). */
export function leggiTutti(tabella, campo, giu = true) {
  return conDb(() => db[tabella].toArray()).then((r) => r.sort((a, b) => ((a[campo] || 0) - (b[campo] || 0)) * (giu ? -1 : 1)));
}
/** Id dei pezzi che hanno almeno una registrazione nello Studio. */
export function pezziConTake() {
  return conDb(() => db.take.toArray()).then((t) => new Set(t.map((x) => x.pezzoId)));
}
/** Le take di un pezzo, in ordine di registrazione. */
export function takeDelPezzo(pezzoId) {
  return conDb(() => db.take.toArray()).then((t) => t.filter((x) => x.pezzoId === pezzoId).sort((a, b) => (a.creata || 0) - (b.creata || 0)));
}

// Le bozze si leggono tutte insieme (getAll) e si ordinano qui: Safari su iPhone a volte non riesce ad aprire
// un cursore sulla tabella ("UnknownError: Unable to open cursor") e con orderBy/filter l'app restava nera (20/12/2026).
/** Tutte le bozze, la più recente per prima; se il database non risponde, lista vuota invece di un errore. */
export function leggiBozze() {
  return conDb(() => db.bozze.toArray())
    .then((tutte) => tutte.sort((a, b) => (b.modificata || 0) - (a.modificata || 0)))
    .catch(() => []);
}
/** Toglie le bozze senza titolo e senza nessun passo acceso. */
export async function eliminaBozzeVuote() {
  const tutte = await conDb(() => db.bozze.toArray());
  const vuote = tutte.filter((b) => !(b.titolo || '').trim() && vuota(normalizzaBozza(b)));
  if (vuote.length) await conDb(() => db.bozze.bulkDelete(vuote.map((b) => b.id)));
  const audio = vuote.flatMap(audioDellaBozza); // suoni propri dei pad di una bozza mai usata
  if (audio.length) await conDb(() => db.audio.bulkDelete(audio));
}

// ---------- Idee ----------
export async function nuovaIdeaTesto(testo) {
  return conDb(() => db.idee.add({ tipo: 'testo', testo, audioId: null, durata: 0, creata: Date.now() }));
}

export async function nuovaIdeaVocale({ blob, mime, durata }) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.idee, async () => {
      const audioId = await db.audio.add({ blob, mime });
      return db.idee.add({ tipo: 'vocale', testo: '', audioId, durata, creata: Date.now() });
    }),
  );
}

export function aggiornaIdea(id, cambi) {
  return conDb(() => db.idee.update(id, cambi));
}

export async function eliminaIdea(idea) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.idee, async () => {
      if (idea.audioId) await db.audio.delete(idea.audioId);
      await db.idee.delete(idea.id);
    }),
  );
}

// ---------- Beat ----------
export async function nuovoBeat({ blob, mime, titolo, produttore, bpm, tonalita, durata }) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.beat, async () => {
      const audioId = await db.audio.add({ blob, mime });
      return db.beat.add({ titolo, produttore, audioId, bpm, tonalita, durata, creata: Date.now() });
    }),
  );
}

export function aggiornaBeat(id, cambi) {
  return conDb(() => db.beat.update(id, cambi));
}

export async function eliminaBeat(beat) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.beat, db.pezzi, async () => {
      await db.pezzi.where('id').above(0).filter((p) => p.beatId === beat.id).modify({ beatId: null });
      await db.audio.delete(beat.audioId);
      await db.beat.delete(beat.id);
    }),
  );
}

export function leggiAudio(id) {
  return conDb(() => db.audio.get(id));
}

// ---------- Take dello Studio ----------
export async function nuovaTake({ pezzoId, blob, offset, durata, sr, ruolo, modo }) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.take, async () => {
      const audioId = await db.audio.add({ blob, mime: 'audio/wav' });
      const id = await db.take.add({ pezzoId, audioId, ruolo, offset, durata, sr, modo, inclusa: 1, creata: Date.now() });
      return { id, audioId };
    }),
  );
}

export function aggiornaTake(id, cambi) {
  return conDb(() => db.take.update(id, cambi));
}

export async function eliminaTake(take) {
  return conDb(() =>
    db.transaction('rw', db.audio, db.take, async () => {
      await db.take.delete(take.id);
      // una take tagliata in due condivide il file: si cancella solo quando non lo usa più nessuno
      if (!(await db.take.filter((x) => x.audioId === take.audioId).count())) await db.audio.delete(take.audioId);
    }),
  );
}

// ---------- Diario: i giorni in cui hai scritto ----------
const oggiChiave = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let ultimoGiorno = '';
export function segnaGiornoScritto() {
  const g = oggiChiave();
  if (g === ultimoGiorno) return;
  ultimoGiorno = g;
  conDb(async () => {
    const r = await db.meta.get('giorni');
    const giorni = new Set(r?.valore || []);
    if (!giorni.has(g)) {
      giorni.add(g);
      await db.meta.put({ chiave: 'giorni', valore: [...giorni] });
    }
  }).catch(() => {
    ultimoGiorno = '';
  });
}
