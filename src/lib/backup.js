// Formato del backup: un file JSON con tutte le note.
// Logica pura, testata: la lettura/scrittura sul database sta in src/db/db.js.

export const VERSIONE_BACKUP = 1;

export function creaBackup(note, adesso = Date.now()) {
  return {
    app: 'amit-studio',
    versione: VERSIONE_BACKUP,
    creato: adesso,
    note: note.map(({ testo, finita, creata, modificata }) => ({ testo, finita: !!finita, creata, modificata })),
  };
}

/**
 * Legge un backup e restituisce solo le note che non ci sono già
 * (stessa data di creazione e stesso testo = già presente).
 * Lancia un errore con un messaggio in italiano se il file non è valido.
 */
export function noteDaRipristinare(dati, esistenti) {
  if (!dati || dati.app !== 'amit-studio' || !Array.isArray(dati.note)) {
    throw new Error('Questo file non è un backup di Amit Studio.');
  }
  const gia = new Set(esistenti.map((n) => `${n.creata}|${n.testo}`));
  const adesso = Date.now();
  return dati.note
    .filter((n) => n && typeof n.testo === 'string')
    .map((n) => ({
      testo: n.testo,
      finita: n.finita ? 1 : 0,
      creata: Number(n.creata) || adesso,
      modificata: Number(n.modificata) || Number(n.creata) || adesso,
    }))
    .filter((n) => !gia.has(`${n.creata}|${n.testo}`));
}
