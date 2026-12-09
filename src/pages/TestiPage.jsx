// Stanza Testi (al centro, si apre qui): tutti i tuoi testi come in Note, la ricerca e il + per iniziarne uno.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuovoPezzo, nuovoProgetto, eliminaPezziVuoti, eliminaIdea, leggiAudio } from '../db/db.js';
import { statoTraccia, riepilogo } from '../lib/progetti.js';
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

function leggiVista() {
  try {
    return sessionStorage.getItem('amit.testi.vista') || 'lavoro';
  } catch {
    return 'lavoro';
  }
}

export default function TestiPage({ attiva, mostra }) {
  const navigate = useNavigate();
  const [vista, setVista] = useState(() => leggiVista()); // lavoro | finiti | progetti
  const finiti = vista === 'finiti';
  const [ricerca, setRicerca] = useState('');
  const [idea, setIdea] = useState(null);

  useEffect(() => {
    if (attiva) eliminaPezziVuoti();
  }, [attiva]);

  const pezzi = useLiveQuery(() => db.pezzi.orderBy('modificata').reverse().toArray(), []);
  const idee = useLiveQuery(() => db.idee.orderBy('creata').reverse().toArray(), []);
  const beat = useLiveQuery(() => db.beat.toArray(), []);
  const progetti = useLiveQuery(() => db.progetti.orderBy('modificata').reverse().toArray(), []);
  const pezziConTake = useLiveQuery(async () => new Set(await db.take.orderBy('pezzoId').uniqueKeys()), []);
  const pezzoPerId = useMemo(() => new Map((pezzi || []).map((p) => [p.id, p])), [pezzi]);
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

  function scegliVista(v) {
    setVista(v);
    try {
      sessionStorage.setItem('amit.testi.vista', v);
    } catch {
      /* ignorato */
    }
  }

  async function crea() {
    if (vista === 'progetti') {
      const id = await nuovoProgetto('');
      navigate(`/progetto/${id}`, { state: { nuovo: true } });
      return;
    }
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
      filigrana
      sopra={<Marchio onClick={() => navigate('/tu')} />}
      fuori={
        <button className="tasto-nuovo" onClick={crea} aria-label={vista === 'progetti' ? 'Nuovo progetto' : 'Nuovo testo'}>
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

      <div className="interruttore tre" role="tablist" aria-label="Cosa vedere">
        <span
          className="interruttore-cursore"
          style={{ transform: `translateX(${['lavoro', 'finiti', 'progetti'].indexOf(vista) * 100}%)` }}
          aria-hidden="true"
        />
        {[
          ['lavoro', 'In lavorazione', nLavoro],
          ['finiti', 'Finiti', nFiniti],
          ['progetti', 'Progetti', progetti?.length || 0],
        ].map(([k, nome, n]) => (
          <button key={k} role="tab" aria-selected={vista === k} className={vista === k ? 'on' : ''} onClick={() => scegliVista(k)}>
            {nome} <span className="conta">{n}</span>
          </button>
        ))}
      </div>

      {vista === 'progetti' && (
        <ul className="lista progetti">
          {(progetti || []).map((pr) => {
            const stati = (pr.tracce || []).map((id) => statoTraccia(pezzoPerId.get(id), pezziConTake?.has(id) ? 1 : 0));
            const r = riepilogo(stati);
            return (
              <li key={pr.id}>
                <Link to={`/progetto/${pr.id}`} className="voce voce-progetto">
                  <div className="nome-progetto">{pr.nome || 'Senza nome'}</div>
                  <Meta
                    className="voce-info"
                    parti={[`${r.tracce} ${r.tracce === 1 ? 'traccia' : 'tracce'}`, r.registrate && `${r.registrate} registrate`, r.finite && `${r.finite} finite`]}
                  />
                  {r.tracce > 0 && (
                    <div className="avanzamento" aria-hidden="true">
                      {stati.map((s, i) => (
                        <i key={i} className={s} />
                      ))}
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {vista === 'progetti' && progetti && progetti.length === 0 && (
        <p className="vuoto">Un progetto è un EP, un album o un mixtape. Tocca + per crearlo e metterci dentro i tuoi pezzi.</p>
      )}

      {ideeFiltrate.length > 0 && vista === 'lavoro' && (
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
        {risultati && vista !== 'progetti' &&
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

      {risultati && vista !== 'progetti' && risultati.length === 0 && (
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
