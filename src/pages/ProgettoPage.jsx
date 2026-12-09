// Un progetto (EP, album, mixtape): il nome, le tracce in ordine e a che punto è ognuna.
// Tocca una traccia per aprire il testo; dal menu della traccia la sposti o la togli.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, aggiornaProgetto, eliminaProgetto, nuovoPezzo } from '../db/db.js';
import { titolo as titoloDi, dataBreve } from '../lib/testo.js';
import { statoTraccia, riepilogo, sposta, pezziFuori, NOMI_STATO } from '../lib/progetti.js';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';
import Meta from '../components/Meta.jsx';

export default function ProgettoPage() {
  const { id: idTesto } = useParams();
  const id = Number(idTesto);
  const navigate = useNavigate();
  const location = useLocation();
  const progetto = useLiveQuery(() => db.progetti.get(id).then((p) => p || null), [id]);
  const pezzi = useLiveQuery(() => db.pezzi.orderBy('modificata').reverse().toArray(), []);
  const conTake = useLiveQuery(async () => new Set(await db.take.orderBy('pezzoId').uniqueKeys()), []);
  const [nome, setNome] = useState(null);
  const [foglio, setFoglio] = useState(null); // 'aggiungi' | 'menu' | 'elimina' | { traccia: i }
  const campoNome = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (progetto && nome === null) setNome(progetto.nome || '');
  }, [progetto, nome]);
  useEffect(() => {
    if (progetto && location.state?.nuovo) campoNome.current?.focus();
  }, [progetto, location.state]);

  const perId = useMemo(() => new Map((pezzi || []).map((p) => [p.id, p])), [pezzi]);
  const tracce = progetto?.tracce || [];
  const stati = tracce.map((t) => statoTraccia(perId.get(t), conTake?.has(t) ? 1 : 0));
  const r = riepilogo(stati);

  function salvaNome() {
    if (progetto && nome !== null && nome !== progetto.nome) aggiornaProgetto(id, { nome: nome.trim() });
  }
  const cambiaTracce = (nuove) => aggiornaProgetto(id, { tracce: nuove });

  async function nuovaTraccia() {
    setFoglio(null);
    const p = await nuovoPezzo();
    await cambiaTracce([...tracce, p]);
    navigate(`/pezzo/${p}`, { state: { nuovo: true, da: `/progetto/${id}` } });
  }

  if (progetto === undefined) return <div className="pagina" />;
  if (progetto === null) {
    return (
      <div className="pagina">
        <button className="tasto-testo" onClick={() => navigate('/')}>
          <Icona nome="indietro" size={20} /> Testi
        </button>
        <p className="vuoto">Questo progetto non esiste più.</p>
      </div>
    );
  }

  const traccia = foglio && typeof foglio === 'object' ? foglio.traccia : null;

  return (
    <div className="pagina pagina-pezzo pagina-progetto">
      <header className="testa testa-pezzo">
        <button
          className="tasto-testo"
          onClick={() => {
            salvaNome();
            navigate('/');
          }}
        >
          <Icona nome="indietro" size={20} /> Testi
        </button>
        <button className="tasto-icona" aria-label="Altro" onClick={() => setFoglio('menu')}>
          <Icona nome="altro" />
        </button>
      </header>

      <input
        ref={campoNome}
        className="campo-titolo"
        value={nome ?? ''}
        onChange={(e) => setNome(e.target.value)}
        onBlur={salvaNome}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        placeholder="Nome del progetto"
        enterKeyHint="done"
        autoComplete="off"
      />
      <Meta
        className="conta-barre"
        parti={[
          `${r.tracce} ${r.tracce === 1 ? 'traccia' : 'tracce'}`,
          `${r.registrate} registrate`,
          `${r.finite} finite`,
          `iniziato ${dataBreve(progetto.creata)}`,
        ]}
      />

      <ol className="lista tracklist">
        {tracce.map((t, i) => {
          const p = perId.get(t);
          return (
            <li key={`${t}-${i}`} className="riga-traccia">
              <span className="numero-traccia">{String(i + 1).padStart(2, '0')}</span>
              {p ? (
                <button className="traccia-apri" onClick={() => navigate(`/pezzo/${t}`, { state: { da: `/progetto/${id}` } })}>
                  <span className="voce-titolo">{titoloDi(p)}</span>
                  <span className={`stato-traccia ${stati[i]}`}>{NOMI_STATO[stati[i]]}</span>
                </button>
              ) : (
                <span className="traccia-apri">
                  <span className="voce-titolo tenue">Testo eliminato</span>
                </span>
              )}
              <button className="tasto-icona" aria-label="Sposta o togli" onClick={() => setFoglio({ traccia: i })}>
                <Icona nome="altro" />
              </button>
            </li>
          );
        })}
      </ol>
      {tracce.length === 0 && <p className="vuoto vicino">Metti dentro i pezzi nell'ordine della tracklist.</p>}

      <div className="due-tasti">
        <button className="tasto-bordo" onClick={() => setFoglio('aggiungi')}>
          Aggiungi testo
        </button>
        <button className="tasto-bordo" onClick={nuovaTraccia}>
          Traccia nuova
        </button>
      </div>

      <Foglio aperto={foglio === 'aggiungi'} onChiudi={() => setFoglio(null)} titolo="Quale testo metti nel progetto?">
        <div className="foglio-scorre">
          {pezziFuori(pezzi || [], tracce).map((p) => (
            <button
              key={p.id}
              className="foglio-voce"
              onClick={() => {
                setFoglio(null);
                cambiaTracce([...tracce, p.id]);
              }}
            >
              {titoloDi(p)}
            </button>
          ))}
          {pezzi && pezziFuori(pezzi, tracce).length === 0 && <p className="foglio-nota">Tutti i tuoi testi sono già qui.</p>}
        </div>
      </Foglio>

      <Foglio aperto={traccia !== null} onChiudi={() => setFoglio(null)} titolo={traccia !== null ? titoloDi(perId.get(tracce[traccia]) || {}) : ''}>
        {traccia > 0 && (
          <button
            className="foglio-voce"
            onClick={() => {
              setFoglio(null);
              cambiaTracce(sposta(tracce, traccia, -1));
            }}
          >
            Sposta su
          </button>
        )}
        {traccia !== null && traccia < tracce.length - 1 && (
          <button
            className="foglio-voce"
            onClick={() => {
              setFoglio(null);
              cambiaTracce(sposta(tracce, traccia, 1));
            }}
          >
            Sposta giù
          </button>
        )}
        <button
          className="foglio-voce pericolo"
          onClick={() => {
            setFoglio(null);
            cambiaTracce(tracce.filter((_, j) => j !== traccia));
          }}
        >
          Togli dal progetto
        </button>
      </Foglio>

      <Foglio aperto={foglio === 'menu'} onChiudi={() => setFoglio(null)}>
        <button className="foglio-voce pericolo" onClick={() => setFoglio('elimina')}>
          Elimina il progetto
        </button>
      </Foglio>
      <Foglio aperto={foglio === 'elimina'} onChiudi={() => setFoglio(null)} titolo="Eliminare il progetto? I testi restano in Testi.">
        <button
          className="foglio-voce pericolo"
          onClick={async () => {
            await eliminaProgetto(id);
            navigate('/');
          }}
        >
          Elimina il progetto
        </button>
      </Foglio>
    </div>
  );
}
