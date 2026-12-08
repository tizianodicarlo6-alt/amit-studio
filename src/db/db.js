// Database sul telefono (IndexedDB tramite Dexie).
// Se cambi lo schema: aggiungi una nuova db.version(n), non modificare quelle vecchie.
import Dexie from 'dexie';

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

export async function nuovaNota() {
  const adesso = Date.now();
  return db.note.add({ titolo: '', testo: '', finita: 0, creata: adesso, modificata: adesso });
}

/** Salva titolo e testo insieme. */
export function salvaNota(id, { titolo, testo }) {
  return db.note.update(id, { titolo, testo, modificata: Date.now() });
}

export function segnaFinita(id, finita) {
  return db.note.update(id, { finita: finita ? 1 : 0, modificata: Date.now() });
}

export function eliminaNota(id) {
  return db.note.delete(id);
}

/** Toglie le note rimaste vuote (si tocca "+" e si torna indietro senza scrivere). */
export function eliminaVuote() {
  return db.note.filter((n) => !(n.testo || '').trim() && !(n.titolo || '').trim()).delete();
}
