// Progetti: un EP, un album o un mixtape che raccoglie i pezzi come tracce in ordine.
// Un progetto nel database: { nome, tracce: [id dei pezzi in ordine], creata, modificata }.

/** A che punto è un pezzo: vuota, testo, beat, registrata (ha take), finita; mancante se è stato eliminato. */
export function statoTraccia(pezzo, nTake = 0) {
  if (!pezzo) return 'mancante';
  if (pezzo.finito) return 'finita';
  if (nTake > 0) return 'registrata';
  if (pezzo.beatId) return 'beat';
  if ((pezzo.testo || '').trim() || (pezzo.titolo || '').trim()) return 'testo';
  return 'vuota';
}

export const NOMI_STATO = {
  vuota: 'Da iniziare',
  testo: 'Solo testo',
  beat: 'Testo e beat',
  registrata: 'Registrata',
  finita: 'Finita',
  mancante: 'Eliminata',
};

/** Quante tracce, quante registrate (anche finite), quante finite. */
export function riepilogo(stati) {
  return {
    tracce: stati.length,
    registrate: stati.filter((s) => s === 'registrata' || s === 'finita').length,
    finite: stati.filter((s) => s === 'finita').length,
  };
}

/** Sposta l'elemento in posizione i di un passo (-1 su, +1 giù). */
export function sposta(lista, i, passo) {
  const j = i + passo;
  if (j < 0 || j >= lista.length) return lista;
  const nuova = [...lista];
  [nuova[i], nuova[j]] = [nuova[j], nuova[i]];
  return nuova;
}

/** I pezzi che non sono ancora tracce di questo progetto. */
export function pezziFuori(pezzi, tracce) {
  const dentro = new Set(tracce);
  return pezzi.filter((p) => !dentro.has(p.id));
}
