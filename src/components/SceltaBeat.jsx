// Dentro un foglio: importa un beat dal telefono oppure scegline uno della libreria.
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db.js';
import Meta from './Meta.jsx';

export default function SceltaBeat({ attuale, onScegli, onImporta }) {
  const beat = useLiveQuery(() => db.beat.orderBy('creata').reverse().toArray(), []);
  return (
    <div className="scelta-beat">
      <button className="foglio-voce" onClick={onImporta}>
        Importa un beat dal telefono
      </button>
      {beat?.map((b) => (
        <button key={b.id} className={`foglio-voce voce-beat${b.id === attuale ? ' scelto' : ''}`} onClick={() => onScegli(b.id)}>
          {b.titolo}
          <Meta className="voce-info" parti={[b.produttore && `prod. ${b.produttore}`, b.bpm && `${b.bpm} bpm`, b.tonalita, b.id === attuale && 'in uso']} />
        </button>
      ))}
      {attuale && (
        <button className="foglio-voce tenue" onClick={() => onScegli(null)}>
          Togli il beat da questo testo
        </button>
      )}
    </div>
  );
}
