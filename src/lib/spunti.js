// Spunto del giorno: una parola, un tema e un vincolo tecnico. Uguale per tutto il giorno, cambia a mezzanotte.
// Niente AI: sono elenchi scritti a mano e una scelta fissa in base alla data.

const PAROLE = [
  'cemento', 'specchio', 'binario', 'cicatrice', 'fumo', 'corona', 'labirinto', 'neon', 'radice', 'tempesta',
  'chiave', 'ombra', 'vetro', 'deserto', 'sirena', 'polvere', 'ponte', 'orologio', 'fiamma', 'gabbia',
  'marea', 'inchiostro', 'cartolina', 'semaforo', 'tetto', 'lucchetto', 'eco', 'trincea', 'faro', 'ghiaccio',
  'bussola', 'periferia', 'promessa', 'catena', 'altalena', 'scacchiera', 'sabbia', 'tatuaggio', 'motore', 'finestra',
];

const TEMI = [
  'la prima volta che hai capito chi eri',
  'una persona che non c\'è più',
  'il quartiere alle 4 di notte',
  'quello che non hai mai detto a tua madre',
  'un sogno che hai lasciato andare',
  'la rabbia che diventa disciplina',
  'soldi: quanto valgono davvero',
  'una lettera a te stesso tra dieci anni',
  'il silenzio dopo una lite',
  'la strada che hai fatto per arrivare qui',
  'un amico che è cambiato',
  'la paura di fallire davanti a tutti',
  'il palco, un minuto prima di salire',
  'la città vista dal finestrino',
  'una cosa che hai perso e una che hai trovato',
];

const VINCOLI = [
  '4 barre tutte in -ale',
  '4 barre con una rima interna in ogni riga',
  'una quartina AABB con rime di almeno 3 sillabe',
  '8 barre senza mai usare la parola "io"',
  '4 barre che finiscono tutte con una parola tronca (città, perché…)',
  'una quartina ABAB',
  '4 barre in cui ogni riga ha lo stesso numero di sillabe',
  'chiudi la strofa con un gioco di parole sulla parola del giorno',
  '4 barre con un\'allitterazione per riga',
  '8 barre e il ritornello in 4 righe',
  'una quartina con almeno due assonanze dentro la stessa riga',
  '4 barre in -ore, ma niente "amore" e "cuore"',
];

/** Numero stabile per una data (anno, mese, giorno). */
function seme(data) {
  const s = `${data.getFullYear()}-${data.getMonth() + 1}-${data.getDate()}`;
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function spuntoDelGiorno(data = new Date(), giro = 0) {
  const h = seme(data) + giro * 7919;
  return {
    parola: PAROLE[h % PAROLE.length],
    tema: TEMI[Math.floor(h / 7) % TEMI.length],
    vincolo: VINCOLI[Math.floor(h / 13) % VINCOLI.length],
  };
}

/** Il testo di partenza del pezzo che nasce da uno spunto. */
export function testoDaSpunto(s) {
  return `Parola: ${s.parola}\nTema: ${s.tema}\nVincolo: ${s.vincolo}\n\n`;
}
