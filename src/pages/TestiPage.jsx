// Stanza Testi (al centro, si apre qui): tutti i tuoi testi come in Note, la ricerca e il + per iniziarne uno.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuovoPezzo, eliminaPezziVuoti, eliminaIdea, leggiAudio } from '../db/db.js';
import { titolo, anteprima, cerca, dataBreve, conteggi, normalizza } from '../lib/testo.js';
import Pannello, { Marchio } from '../components/Pannello.jsx';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';
import Meta from '../components/Meta.jsx';

function infoPezzo(p, beat) {
  const { righe } = conteggi(p.testo);
  const parti = [dataBreve(p.modificata)];
  if (righe) parti.push(`${righe} ${righe === 1 ? 'barra' : 'barre'}`);
  if (beat) parti.push(beat.bpm ? `beat ${beat.bpm} bpm` : 'beat');
  return parti;
}

const minuti = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export default function TestiPage({ attiva, mostra }) {
  const navigate = useNavigate();
  const [finiti, setFiniti] = useState(false);
  const [ricerca, setRicerca] = useState('');
  const [idea, setIdea] = useState(null);

  useEffect(() => {
    if (attiva) eliminaPezziVuoti();
  }, [attiva]);

  const pezzi = useLiveQuery(() => db.pezzi.orderBy('modificata').reverse().toArray(), []);
  const idee = useLiveQuery(() => db.idee.orderBy('creata').reverse().toArray(), []);
  const beat = useLiveQuery(() => db.beat.toArray(), []);
  const beatPerId = useMemo(() => new Map((beat || []).map((b) => [b.id, b])), [beat]);

  const risultati = useMemo(() => {
    if (!pezzi) return null;
    return cerca(
      pezzi.filter((p) => !!p.finito === finiti),
      ricerca,
    );
  }, [pezzi, finiti, ricerca]);

  const ideeFiltrate = useMemo(() => {
    if (!idee) return [];
    const q = normalizza(ricerca).trim();
    if (!q || q.startsWith('-')) return q ? [] : idee;
    return idee.filter((i) => normalizza(i.testo).includes(q));
  }, [idee, ricerca]);

  const nLavoro = pezzi ? pezzi.filter((p) => !p.finito).length : 0;
  const nFiniti = pezzi ? pezzi.length - nLavoro : 0;

  async function crea() {
    const id = await nuovoPezzo();
    navigate(`/pezzo/${id}`, { state: { nuovo: true } });
  }

  async function daIdea(i) {
    setIdea(null);
    const id = await nuovoPezzo({ testo: i.testo || '' });
    // Una frase scritta passa nel testo; un vocale resta tra le idee, così non si perde.
    if (i.tipo === 'testo') await eliminaIdea(i);
    navigate(`/pezzo/${id}`);
  }

  return (
    <Pannello
      titolo="Testi"
      sopra={<Marchio onClick={() => navigate('/tu')} />}
      fuori={
        <button className="tasto-nuovo" onClick={crea} aria-label="Nuovo testo">
          <Icona nome="nuova" size={26} spessore={2.2} />
        </button>
      }
    >
      <label className="ricerca">
        <Icona nome="cerca" size={17} />
        <input
          type="search"
          placeholder="Cerca, anche -ore per le finali"
          value={ricerca}
          onChange={(e) => setRicerca(e.target.value)}
          enterKeyHint="search"
          autoCorrect="off"
          autoCapitalize="none"
        />
        {ricerca && (
          <button className="tasto-icona piccolo" aria-label="Cancella ricerca" onClick={() => setRicerca('')}>
            <Icona nome="chiudi" size={15} />
          </button>
        )}
      </label>

      <div className="interruttore" role="tablist" aria-label="Quali testi">
        <span className="interruttore-cursore" style={{ transform: finiti ? 'translateX(100%)' : 'none' }} aria-hidden="true" />
        <button role="tab" aria-selected={!finiti} className={!finiti ? 'on' : ''} onClick={() => setFiniti(false)}>
          In lavorazione <span className="conta">{nLavoro}</span>
        </button>
        <button role="tab" aria-selected={finiti} className={finiti ? 'on' : ''} onClick={() => setFiniti(true)}>
          Finiti <span className="conta">{nFiniti}</span>
        </button>
      </div>

      {ideeFiltrate.length > 0 && !finiti && (
        <section className="idee">
          <div className="etichetta">Idee</div>
          <ul className="idee-lista">
            {ideeFiltrate.map((i) => (
              <li key={i.id}>
                <button className="idea" onClick={() => setIdea(i)}>
                  {i.tipo === 'vocale' ? (
                    <span className="idea-vocale">
                      <Icona nome="mic" size={15} /> Vocale {minuti(i.durata)}
                    </span>
                  ) : (
                    <span className="idea-testo">{i.testo}</span>
                  )}
                  <span className="idea-data">{dataBreve(i.creata)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="lista">
        {risultati &&
          risultati.map(({ nota: p, riga }, n) => (
            <li key={p.id} style={{ '--n': Math.min(n, 12) }}>
              <Link to={`/pezzo/${p.id}`} className="voce">
                <div className="voce-titolo">{titolo(p)}</div>
                <div className="voce-sotto">
                  <Meta className="voce-info" parti={infoPezzo(p, beatPerId.get(p.beatId))} />
                  {(riga || anteprima(p.testo)) && <span className="voce-anteprima">{riga || anteprima(p.testo)}</span>}
                </div>
              </Link>
            </li>
          ))}
      </ul>

      {risultati && risultati.length === 0 && (
        <p className="vuoto">
          {ricerca ? 'Nessun risultato.' : finiti ? 'Qui finiscono i testi che chiudi.' : 'Tocca + e scrivi la prima barra.'}
        </p>
      )}

      <FoglioIdea
        idea={idea}
        onChiudi={() => setIdea(null)}
        onPezzo={daIdea}
        onElimina={async (i) => {
          setIdea(null);
          await eliminaIdea(i);
          mostra('Idea eliminata.');
        }}
      />
    </Pannello>
  );
}

function FoglioIdea({ idea, onChiudi, onPezzo, onElimina }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let u = '';
    let attivo = true;
    if (idea?.audioId) {
      leggiAudio(idea.audioId).then((a) => {
        if (attivo && a) {
          u = URL.createObjectURL(a.blob);
          setUrl(u);
        }
      });
    }
    return () => {
      attivo = false;
      if (u) URL.revokeObjectURL(u);
      setUrl('');
    };
  }, [idea]);

  return (
    <Foglio aperto={!!idea} onChiudi={onChiudi} titolo={idea?.tipo === 'vocale' ? 'Vocale' : 'Idea'}>
      {idea?.tipo === 'testo' && <p className="idea-intera">{idea.testo}</p>}
      {idea?.tipo === 'vocale' && url && <audio className="lettore" src={url} controls playsInline />}
      {idea && (
        <>
          <button className="foglio-voce" onClick={() => onPezzo(idea)}>
            Inizia un testo da qui
          </button>
          <button className="foglio-voce pericolo" onClick={() => onElimina(idea)}>
            Elimina
          </button>
        </>
      )}
    </Foglio>
  );
}
