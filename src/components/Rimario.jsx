// Rimario: rime, assonanze e multisillabiche della parola dove sei col cursore. Funziona offline.
import { useEffect, useState } from 'react';
import { loadIndex, suggest } from '../lib/rimario.js';
import Foglio from './Foglio.jsx';

export default function Rimario({ parola, prima, aperto, onChiudi, onScegli }) {
  const [res, setRes] = useState(null);
  const [errore, setErrore] = useState('');

  useEffect(() => {
    if (!aperto || !parola) return;
    let attivo = true;
    setRes(null);
    setErrore('');
    loadIndex()
      .then((indice) => {
        if (attivo) setRes(suggest(indice, parola, prima, 40));
      })
      .catch(() => {
        if (attivo) setErrore('Il rimario non è ancora sul telefono: apri l\'app una volta con internet.');
      });
    return () => {
      attivo = false;
    };
  }, [aperto, parola, prima]);

  const Gruppo = ({ nome, parole, nota }) =>
    parole?.length ? (
      <div className="rim-gruppo">
        <div className="etichetta rim-nome">
          {nome} {nota && <span className="rim-nota">{nota}</span>}
        </div>
        <div className="rim-parole">
          {parole.map((p) => (
            <button key={p} className="rim-parola" onClick={() => onScegli(p)}>
              {p}
            </button>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <Foglio aperto={aperto} onChiudi={onChiudi} titolo={parola ? `Rime per "${parola}"` : 'Rimario'}>
      <div className="rimario">
        {!parola && <p className="foglio-nota">Metti il cursore su una parola, poi tocca Rime.</p>}
        {errore && <p className="foglio-nota">{errore}</p>}
        {parola && !res && !errore && <p className="foglio-nota">Cerco…</p>}
        {res && (
          <>
            <Gruppo nome="Rime" parole={res.rime} />
            <Gruppo nome="Multisillabiche" parole={res.multi} nota={res.target ? `vocali ${res.target}` : ''} />
            <Gruppo nome="Assonanze" parole={res.assonanze} />
            {!res.rime.length && !res.multi.length && !res.assonanze.length && (
              <p className="foglio-nota">Nessuna parola trovata. Le parole inventate e lo slang non sono nell'elenco.</p>
            )}
            <p className="foglio-nota">Tocca una parola per scriverla nel testo.</p>
          </>
        )}
      </div>
    </Foglio>
  );
}
