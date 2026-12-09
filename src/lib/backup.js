// Formato del backup: un file JSON con tutto il laboratorio.
// Logica pura, testata: la lettura/scrittura sul database sta in src/db/backupDb.js.
// Versione 3: pezzi, idee, beat e i file audio (in base64).
// Si leggono anche i backup vecchi (versione 1 e 2: solo "note", che diventano pezzi).

export const VERSIONE_BACKUP = 3;
const ERRORE = 'Questo file non è un backup di Amit Studio.';

/** audio: [{ id, mime, base64 }] già convertiti. */
export function creaBackup({ pezzi = [], idee = [], beat = [], audio = [], meta = [] }, adesso = Date.now()) {
  const m = new Map(meta.map((x) => [x.chiave, x.valore]));
  const metaFile = {};
  if (typeof m.get('nome') === 'string' && m.get('nome')) metaFile.nome = m.get('nome');
  if (Array.isArray(m.get('giorni'))) metaFile.giorni = m.get('giorni');
  return {
    app: 'amit-studio',
    versione: VERSIONE_BACKUP,
    creato: adesso,
    pezzi: pezzi.map(({ titolo, testo, finito, beatId, creata, modificata }) => ({
      titolo: titolo || '',
      testo: testo || '',
      finito: !!finito,
      beatId: beatId ?? null,
      creata,
      modificata,
    })),
    idee: idee.map(({ tipo, testo, audioId, durata, creata }) => ({ tipo, testo: testo || '', audioId: audioId ?? null, durata: durata || 0, creata })),
    beat: beat.map(({ id, titolo, produttore, audioId, bpm, tonalita, durata, creata }) => ({
      vecchioId: id,
      titolo,
      produttore: produttore || '',
      audioId,
      bpm: bpm ?? null,
      tonalita: tonalita || '',
      durata: durata || 0,
      creata,
    })),
    audio: audio.map(({ id, mime, base64 }) => ({ id, mime, base64 })),
    meta: metaFile,
  };
}

const chiavePezzo = (p) => `${p.creata}|${p.titolo || ''}|${p.testo}`;
const chiaveIdea = (i) => `${i.creata}|${i.tipo}|${i.testo || ''}`;
const chiaveBeat = (b) => `${b.creata}|${b.titolo}`;
const num = (x, riserva) => Number(x) || riserva;

/**
 * Legge un backup e restituisce solo quello che non c'è già.
 * esistenti: { pezzi, idee, beat, meta } dal database (i beat con il loro id).
 * Ritorna { pezzi, idee, beat, audio, beatGia, meta } dove idee e beat puntano ancora agli id audio del file
 * (audioId vecchi) e i pezzi al vecchioId del beat: il database li ricollega quando li inserisce.
 */
export function daRipristinare(dati, esistenti = {}) {
  if (!dati || dati.app !== 'amit-studio') throw new Error(ERRORE);
  const adesso = Date.now();

  // Backup vecchi: solo note di testo.
  const pezziFile = Array.isArray(dati.pezzi)
    ? dati.pezzi
    : Array.isArray(dati.note)
      ? dati.note.map((n) => ({ ...n, finito: n.finita }))
      : null;
  if (!pezziFile) throw new Error(ERRORE);

  const giaP = new Set((esistenti.pezzi || []).map(chiavePezzo));
  const giaI = new Set((esistenti.idee || []).map(chiaveIdea));
  const giaB = new Set((esistenti.beat || []).map(chiaveBeat));

  const pezzi = pezziFile
    .filter((p) => p && typeof p.testo === 'string')
    .map((p) => ({
      titolo: typeof p.titolo === 'string' ? p.titolo : '',
      testo: p.testo,
      finito: p.finito ? 1 : 0,
      beatId: p.beatId ?? null,
      creata: num(p.creata, adesso),
      modificata: num(p.modificata, num(p.creata, adesso)),
    }))
    .filter((p) => !giaP.has(chiavePezzo(p)));

  const idee = (Array.isArray(dati.idee) ? dati.idee : [])
    .filter((i) => i && (i.tipo === 'testo' || i.tipo === 'vocale'))
    .map((i) => ({ tipo: i.tipo, testo: i.testo || '', audioId: i.audioId ?? null, durata: i.durata || 0, creata: num(i.creata, adesso) }))
    .filter((i) => !giaI.has(chiaveIdea(i)));

  // I beat già nel telefono non si rimettono, ma i pezzi del backup si collegano a loro (beatGia: vecchioId → id).
  const idBeat = new Map((esistenti.beat || []).map((b) => [chiaveBeat(b), b.id]));
  const beatGia = {};
  const beat = (Array.isArray(dati.beat) ? dati.beat : [])
    .filter((b) => b && b.audioId != null)
    .map((b) => ({ ...b, creata: num(b.creata, adesso) }))
    .filter((b) => {
      if (!giaB.has(chiaveBeat(b))) return true;
      if (b.vecchioId != null) beatGia[b.vecchioId] = idBeat.get(chiaveBeat(b));
      return false;
    });

  // Nome d'artista: solo se sul telefono manca. Giorni del diario: si uniscono.
  const metaTel = new Map((esistenti.meta || []).map((x) => [x.chiave, x.valore]));
  const metaFile = dati.meta && typeof dati.meta === 'object' ? dati.meta : {};
  const meta = {};
  if (typeof metaFile.nome === 'string' && metaFile.nome && !metaTel.get('nome')) meta.nome = metaFile.nome;
  if (Array.isArray(metaFile.giorni)) {
    const tel = Array.isArray(metaTel.get('giorni')) ? metaTel.get('giorni') : [];
    const uniti = [...new Set([...tel, ...metaFile.giorni.filter((g) => typeof g === 'string')])].sort();
    if (uniti.length !== tel.length) meta.giorni = uniti;
  }

  const usati = new Set([...idee.map((i) => i.audioId), ...beat.map((b) => b.audioId)].filter((x) => x != null));
  const audio = (Array.isArray(dati.audio) ? dati.audio : []).filter((a) => a && usati.has(a.id) && typeof a.base64 === 'string');

  return { pezzi, idee, beat, audio, beatGia, meta };
}
