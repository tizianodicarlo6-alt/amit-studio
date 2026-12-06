// Logica pura sui testi: titolo, anteprima, blocchi, ricerca, nome file.
// Niente React e niente database qui, così si può testare con `npm test`.

const TITOLO_VUOTO = 'Nuova nota';

function righePiene(testo) {
  return (testo || '')
    .split('\n')
    .map((r) => r.trim())
    .filter(Boolean);
}

/** La prima riga scritta fa da titolo, come nell'app Note. */
export function titolo(testo) {
  const prima = righePiene(testo)[0];
  if (!prima) return TITOLO_VUOTO;
  return prima.length > 80 ? prima.slice(0, 80).trimEnd() + '…' : prima;
}

/** La seconda riga scritta, per l'anteprima nella lista. */
export function anteprima(testo) {
  return righePiene(testo)[1] || '';
}

/**
 * Divide il testo in blocchi (quartine o "pensieri") separati da almeno una riga vuota.
 * Ogni blocco è la lista delle sue righe.
 */
export function blocchi(testo) {
  const risultato = [];
  let corrente = [];
  for (const riga of (testo || '').split('\n')) {
    if (riga.trim() === '') {
      if (corrente.length) risultato.push(corrente);
      corrente = [];
    } else {
      corrente.push(riga.trimEnd());
    }
  }
  if (corrente.length) risultato.push(corrente);
  return risultato;
}

/** Il testo senza la riga del titolo. */
export function corpo(testo) {
  const righe = (testo || '').split('\n');
  const i = righe.findIndex((r) => r.trim());
  return i === -1 ? '' : righe.slice(i + 1).join('\n');
}

/** Numero di blocchi e di barre scritte (il titolo non conta), per la riga in fondo all'editor. */
export function conteggi(testo) {
  const b = blocchi(corpo(testo));
  return { blocchi: b.length, righe: b.reduce((n, x) => n + x.length, 0) };
}

/** Minuscolo e senza accenti: "Città" e "citta" si trovano a vicenda. */
export function normalizza(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * Cerca nelle note. Restituisce le note che contengono la ricerca, con la riga trovata.
 * Se la ricerca comincia con "-" (es. "-ore") trova le parole che finiscono così.
 */
export function cerca(note, ricerca) {
  const q = normalizza(ricerca).trim();
  if (!q) return note.map((n) => ({ nota: n, riga: null }));

  const perFinale = q.startsWith('-') && q.length > 1;
  const finale = q.slice(1);
  const trova = perFinale
    ? (riga) =>
        normalizza(riga)
          .split(/[^a-z0-9']+/)
          .some((p) => p.length > finale.length && p.endsWith(finale))
    : (riga) => normalizza(riga).includes(q);

  const risultati = [];
  for (const nota of note) {
    const riga = (nota.testo || '').split('\n').find((r) => r.trim() && trova(r));
    if (riga) risultati.push({ nota, riga: riga.trim() });
  }
  return risultati;
}

/** Nome del file per "Salva su File", preso dal titolo. */
export function nomeFile(testo) {
  const base = titolo(testo)
    .replace(/…$/, '')
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return (base || 'testo') + '.txt';
}

/** Data breve per la lista: "14:32" oggi, "ieri", altrimenti "3 dic". */
export function dataBreve(ms, adesso = Date.now()) {
  const d = new Date(ms);
  const oggi = new Date(adesso);
  const stessoGiorno = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (stessoGiorno(d, oggi)) {
    return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }
  const ieri = new Date(adesso - 86400000);
  if (stessoGiorno(d, ieri)) return 'ieri';
  const opzioni = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== oggi.getFullYear()) opzioni.year = 'numeric';
  return d.toLocaleDateString('it-IT', opzioni);
}
