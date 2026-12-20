// Formato del backup: un file JSON con tutto il laboratorio.
// Logica pura, testata: la lettura/scrittura sul database sta in src/db/backupDb.js.
// Versione 6: pezzi, idee, beat, take dello Studio, progetti (EP/album), bozze di beat, nome e diario, e i file audio (in base64).
// Si leggono anche i backup vecchi (versione 1 e 2: solo "note", che diventano pezzi).

import { normalizzaBozza } from './bozza.js';
import { audioDellaBozza } from './sample.js';

export const VERSIONE_BACKUP = 6;
const ERRORE = 'Questo file non è un backup di Amit Studio.';

/** audio: [{ id, mime, base64 }] già convertiti. */
export function creaBackup({ pezzi = [], idee = [], beat = [], audio = [], meta = [], take = [], progetti = [], bozze = [] }, adesso = Date.now()) {
  const m = new Map(meta.map((x) => [x.chiave, x.valore]));
  const metaFile = {};
  if (typeof m.get('nome') === 'string' && m.get('nome')) metaFile.nome = m.get('nome');
  if (Array.isArray(m.get('giorni'))) metaFile.giorni = m.get('giorni');
  return {
    app: 'amit-studio',
    versione: VERSIONE_BACKUP,
    creato: adesso,
    pezzi: pezzi.map(({ id, titolo, testo, finito, beatId, mix, studio, studioNotes, bpm, provino, creata, modificata }) => ({
      vecchioId: id,
      ...(mix ? { mix } : {}),
      ...(studio ? { studio } : {}),
      ...(studioNotes ? { studioNotes } : {}),
      ...(bpm ? { bpm } : {}),
      ...(provino ? { provino } : {}),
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
    take: take.map(({ pezzoId, audioId, ruolo, offset, durata, sr, modo, inclusa, creata, trimStart, trimEnd, parte, pitch, gainDb }) => ({
      ...(parte != null ? { parte } : {}),
      ...(trimStart != null ? { trimStart } : {}),
      ...(trimEnd != null ? { trimEnd } : {}),
      ...(pitch ? { pitch } : {}),
      ...(gainDb ? { gainDb } : {}),
      pezzoId,
      audioId,
      ruolo: ruolo || 'main',
      offset: offset || 0,
      durata: durata || 0,
      sr,
      modo: modo || 'headphones',
      inclusa: inclusa === 0 ? 0 : 1,
      creata,
    })),
    progetti: progetti.map(({ nome, tracce, creata, modificata }) => ({ nome: nome || '', tracce: Array.isArray(tracce) ? tracce : [], creata, modificata })),
    bozze: bozze.map(({ titolo, bpm, swing, passi, tonalita, strumento, accordi, basso, suonoMelodia, melodia, mix, struttura, sample, suoniPad, creata, modificata }) => ({ titolo: titolo || '', bpm, swing, passi, tonalita, strumento, accordi, basso, suonoMelodia, melodia, mix, struttura: struttura || [], sample: sample || null, suoniPad: suoniPad || {}, creata, modificata })),
    audio: audio.map(({ id, mime, base64 }) => ({ id, mime, base64 })),
    meta: metaFile,
  };
}

const chiavePezzo = (p) => `${p.creata}|${p.titolo || ''}|${p.testo}`;
const chiaveIdea = (i) => `${i.creata}|${i.tipo}|${i.testo || ''}`;
const chiaveBeat = (b) => `${b.creata}|${b.titolo}`;
const chiaveProgetto = (p) => `${p.creata}|${p.nome || ''}`;
const chiaveBozza = (b) => `${b.creata}|${b.titolo || ''}`;
const chiaveTake = (t) => `${t.creata}|${t.durata}|${t.ruolo || 'main'}|${t.parte ?? 0}`;
const num = (x, riserva) => Number(x) || riserva;

/**
 * Legge un backup e restituisce solo quello che non c'è già.
 * esistenti: { pezzi, idee, beat, meta } dal database (i beat con il loro id).
 * Ritorna { pezzi, idee, beat, take, audio, beatGia, pezzoGia, meta }:
 * pezzi e beat hanno vecchioId; take.pezzoId è il vecchioId del pezzo; beatGia/pezzoGia: vecchioId → id già nel telefono. dove idee e beat puntano ancora agli id audio del file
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

  const idPezzo = new Map((esistenti.pezzi || []).map((p) => [chiavePezzo(p), p.id]));
  const pezzoGia = {};
  const pezzi = pezziFile
    .filter((p) => p && typeof p.testo === 'string')
    .map((p) => ({
      vecchioId: p.vecchioId ?? null,
      ...(p.mix && typeof p.mix === 'object' ? { mix: p.mix } : {}),
      ...(p.studio && typeof p.studio === 'object' ? { studio: p.studio } : {}),
      ...(p.studioNotes && typeof p.studioNotes === 'object' ? { studioNotes: p.studioNotes } : {}),
      ...(Number(p.bpm) > 0 ? { bpm: Number(p.bpm) } : {}),
      ...(p.provino && p.provino.audioId != null ? { provino: p.provino } : {}),
      titolo: typeof p.titolo === 'string' ? p.titolo : '',
      testo: p.testo,
      finito: p.finito ? 1 : 0,
      beatId: p.beatId ?? null,
      creata: num(p.creata, adesso),
      modificata: num(p.modificata, num(p.creata, adesso)),
    }))
    .filter((p) => {
      if (!giaP.has(chiavePezzo(p))) return true;
      if (p.vecchioId != null) pezzoGia[p.vecchioId] = idPezzo.get(chiavePezzo(p));
      return false;
    });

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

  // Take: si tengono quelle di pezzi che esistono (nuovi o già nel telefono) e che non ci sono già.
  const pezziNoti = new Set([...pezzi.map((p) => p.vecchioId), ...Object.keys(pezzoGia).map(Number)]);
  const giaT = new Set((esistenti.take || []).map((t) => `${t.pezzoId}|${chiaveTake(t)}`));
  const take = (Array.isArray(dati.take) ? dati.take : [])
    .filter((t) => t && t.audioId != null && pezziNoti.has(t.pezzoId))
    .filter((t) => !giaT.has(`${pezzoGia[t.pezzoId] ?? 'nuovo'}|${chiaveTake(t)}`));

  // Bozze di beat: riparate (16 passi, BPM nei limiti); quelle già nel telefono non si rimettono.
  const giaBz = new Set((esistenti.bozze || []).map(chiaveBozza));
  const bozze = (Array.isArray(dati.bozze) ? dati.bozze : [])
    .filter((b) => b && typeof b === 'object')
    .map((b) => normalizzaBozza({ ...b, creata: num(b.creata, adesso), modificata: num(b.modificata, num(b.creata, adesso)) }))
    .filter((b) => !giaBz.has(chiaveBozza(b)));

  // solo l'audio di quello che si rimette davvero (anche sample e suoni dei pad delle bozze nuove)
  const usati = new Set(
    [...idee.map((i) => i.audioId), ...beat.map((b) => b.audioId), ...take.map((t) => t.audioId), ...pezzi.map((p) => p.provino?.audioId), ...bozze.flatMap(audioDellaBozza)].filter((x) => x != null),
  );
  const audio = (Array.isArray(dati.audio) ? dati.audio : []).filter((a) => a && usati.has(a.id) && typeof a.base64 === 'string');

  // Progetti: tracce = vecchioId dei pezzi (il database li ricollega); si tolgono quelle di pezzi sconosciuti.
  const giaPr = new Set((esistenti.progetti || []).map(chiaveProgetto));
  const progetti = (Array.isArray(dati.progetti) ? dati.progetti : [])
    .filter((p) => p && typeof p.nome === 'string')
    .map((p) => ({
      nome: p.nome,
      tracce: (Array.isArray(p.tracce) ? p.tracce : []).filter((id) => pezziNoti.has(id)),
      creata: num(p.creata, adesso),
      modificata: num(p.modificata, num(p.creata, adesso)),
    }))
    .filter((p) => !giaPr.has(chiaveProgetto(p)));

  return { pezzi, idee, beat, take, progetti, bozze, audio, beatGia, pezzoGia, meta };
}
