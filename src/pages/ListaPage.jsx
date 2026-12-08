import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuovaNota, eliminaVuote } from '../db/db.js';
import { titolo, anteprima, cerca, dataBreve, conteggi } from '../lib/testo.js';
import { creaBackup, noteDaRipristinare } from '../lib/backup.js';
import { salvaFile, scegliFile } from '../lib/file.js';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';

function infoNota(nota) {
  const { blocchi, righe } = conteggi(nota.testo);
  const parti = [dataBreve(nota.modificata)];
  if (blocchi) parti.push(`${blocchi} ${blocchi === 1 ? 'blocco' : 'blocchi'}`, `${righe} ${righe === 1 ? 'barra' : 'barre'}`);
  return parti.join(' · ');
}

export default function ListaPage({ finiti = false }) {
  const navigate = useNavigate();
  const [ricerca, setRicerca] = useState('');
  const [menu, setMenu] = useState(false);
  const [avviso, setAvviso] = useState('');

  useEffect(() => {
    eliminaVuote();
  }, []);

  const tutte = useLiveQuery(() => db.note.orderBy('modificata').reverse().toArray(), []);

  const risultati = useMemo(() => {
    if (!tutte) return null;
    const qui = tutte.filter((n) => !!n.finita === finiti);
    return cerca(qui, ricerca);
  }, [tutte, finiti, ricerca]);

  const contaNote = tutte ? tutte.filter((n) => !n.finita).length : 0;
  const contaFiniti = tutte ? tutte.filter((n) => n.finita).length : 0;

  async function crea() {
    const id = await nuovaNota();
    navigate(`/nota/${id}`, { state: { nuova: true } });
  }

  async function salvaBackup() {
    setMenu(false);
    // Usa le note già caricate: niente attese prima della condivisione, altrimenti Safari la blocca.
    const note = tutte || [];
    const oggi = new Date().toISOString().slice(0, 10);
    const esito = await salvaFile(`amit-backup-${oggi}.json`, JSON.stringify(creaBackup(note), null, 1), 'application/json');
    if (esito === 'scaricato') mostra('Backup scaricato.');
  }

  async function ripristina() {
    setMenu(false);
    const testo = await scegliFile();
    if (!testo) return;
    try {
      const esistenti = await db.note.toArray();
      const nuove = noteDaRipristinare(JSON.parse(testo), esistenti);
      if (nuove.length) await db.note.bulkAdd(nuove);
      mostra(nuove.length ? `Ripristinate ${nuove.length} note.` : 'Nessuna nota nuova: ce le hai già tutte.');
    } catch (e) {
      mostra(e instanceof SyntaxError ? 'Questo file non è un backup di Amit Studio.' : e.message);
    }
  }

  function mostra(testo) {
    setAvviso(testo);
    setTimeout(() => setAvviso(''), 3500);
  }

  return (
    <div className="pagina">
      <header className="testata">
        <div className="marchio">
          <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="28" height="28" />
          <span className="etichetta">Amit Studio</span>
        </div>
        <button className="tasto-icona" aria-label="Altro" onClick={() => setMenu(true)}>
          <Icona nome="altro" />
        </button>
      </header>

      <h1 className="titolone">{finiti ? 'Finiti' : 'Testi'}</h1>
      <div className="etichetta sottotitolo">
        {finiti ? `Pezzi chiusi · ${contaFiniti}` : `In lavorazione · ${contaNote}`}
      </div>

      <nav className="schede" aria-label="Sezioni">
        <Link className={!finiti ? 'scheda attiva' : 'scheda'} to="/" replace>
          Note
        </Link>
        <Link className={finiti ? 'scheda attiva' : 'scheda'} to="/finiti" replace>
          Finiti
        </Link>
      </nav>

      <label className="ricerca">
        <Icona nome="cerca" size={16} />
        <input
          type="search"
          placeholder="Cerca, oppure -ore per le finali"
          value={ricerca}
          onChange={(e) => setRicerca(e.target.value)}
          enterKeyHint="search"
          autoCorrect="off"
          autoCapitalize="none"
        />
        {ricerca && (
          <button className="tasto-icona piccolo" aria-label="Cancella ricerca" onClick={() => setRicerca('')}>
            <Icona nome="chiudi" size={16} />
          </button>
        )}
      </label>

      <ul className="lista">
        {risultati &&
          risultati.map(({ nota, riga }) => (
            <li key={nota.id}>
              <Link to={`/nota/${nota.id}`} className="voce">
                <div className="voce-titolo">{titolo(nota)}</div>
                {riga ? (
                  <div className="voce-anteprima">{riga}</div>
                ) : (
                  anteprima(nota.testo) && <div className="voce-anteprima">{anteprima(nota.testo)}</div>
                )}
                <div className="etichetta voce-info">{infoNota(nota)}</div>
              </Link>
            </li>
          ))}
      </ul>

      {risultati && risultati.length === 0 && (
        <p className="vuoto">
          {ricerca
            ? 'Nessun risultato.'
            : finiti
              ? 'Qui finiscono i testi che segni come finiti.'
              : 'Il primo testo parte da qui.'}
        </p>
      )}

      {!finiti && (
        <button className="tasto-nuova" onClick={crea} aria-label="Nuovo testo">
          <Icona nome="nuova" size={28} />
        </button>
      )}

      {avviso && <div className="avviso" role="status">{avviso}</div>}

      <Foglio aperto={menu} onChiudi={() => setMenu(false)} titolo="I tuoi testi">
        <button className="foglio-voce" onClick={salvaBackup}>
          Salva backup su File
        </button>
        <button className="foglio-voce" onClick={ripristina}>
          Ripristina da un backup
        </button>
        <p className="foglio-nota">
          I testi stanno solo su questo telefono. Usa l'app dall'icona sulla schermata Home e salva un backup ogni
          tanto, così non li perdi se cambi telefono.
        </p>
      </Foglio>
    </div>
  );
}
