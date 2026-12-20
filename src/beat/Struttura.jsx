// Struttura del brano: il giro di 4 battute diventa un pezzo (Intro, Strofe, Ritornelli, Bridge, Outro).
// Barra del brano (blocchi lunghi quanto le battute, puntino che scorre), lista delle parti, foglio di ogni parte.
import { useState } from 'react';
import { TIPI, MISURE, MAX_BATTUTE, ciSta, tipo, nuovaParte, strutturaRap, battuteTotali, nomiParti, durataBrano, duplicaParte, spostaParte, togliParte } from '../lib/struttura.js';
import { PARTI } from '../lib/armonia.js';
import Foglio from '../components/Foglio.jsx';

const minuti = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const CORTE = { batteria: 'Bat', accordi: 'Acc', basso: '808', melodia: 'Mel', sample: 'Smp' };
const CORTO = { intro: 'Intro', strofa: 'Strofa', rit: 'Rit', bridge: 'Bridge', outro: 'Outro' };

export default function Struttura({ b, cambia, modo, cambiaModo, suonaDa, battutaOra }) {
  const [foglio, setFoglio] = useState(null); // indice della parte | 'aggiungi'
  const s = b.struttura;
  const nomi = nomiParti(s);
  const tot = battuteTotali(s);
  const inizi = s.map((_, i) => s.slice(0, i).reduce((a, p) => a + p.battute, 0));
  const ora = battutaOra == null ? null : s.findIndex((p, i) => battutaOra >= inizi[i] && battutaOra < inizi[i] + p.battute);
  const metti = (fn) => cambia((p) => ({ struttura: fn(p.struttura) }));
  const aggiorna = (i, c) => metti((st) => st.map((p, k) => (k === i ? { ...p, ...c } : p)));
  const parte = typeof foglio === 'number' ? s[foglio] : null;
  const voci = PARTI.filter((x) => x.id !== 'sample' || b.sample); // l'interruttore del sample solo se c'è un sample

  return (
    <section className="armonia struttura" aria-label="Struttura del brano">
      <div className="armonia-testa">
        <span className="etichetta">Struttura</span>
        {tot > 0 && (
          <span className="nota-tonalita">
            {tot} battute · {minuti(durataBrano(s, b.bpm))}
          </span>
        )}
      </div>

      {s.length === 0 ? (
        <>
          <p className="nota-struttura">Il giro di 4 battute diventa un brano: intro, strofe, ritornelli. In ogni parte scegli cosa suona, per esempio niente batteria nell'intro.</p>
          <div className="groove-lista">
            <button
              className="groove-tasto"
              onClick={() => {
                metti(() => strutturaRap());
                cambiaModo('brano');
              }}
            >
              Struttura rap
            </button>
            <button className="groove-tasto" onClick={() => setFoglio('aggiungi')}>
              Una parte alla volta
            </button>
          </div>
          <p className="nota-bozza">Struttura rap: Intro 4, Ritornello 8, Strofa 16, Ritornello 8, Strofa 16, Ritornello 8, Outro 4.</p>
        </>
      ) : (
        <>
          <div className="modo-suona" role="group" aria-label="Cosa suona il tasto Play">
            <button className={`battuta-tasto${modo === 'giro' ? ' scelto' : ''}`} aria-pressed={modo === 'giro'} onClick={() => cambiaModo('giro')}>
              Giro <small>4 battute in loop</small>
            </button>
            <button className={`battuta-tasto${modo === 'brano' ? ' scelto' : ''}`} aria-pressed={modo === 'brano'} onClick={() => cambiaModo('brano')}>
              Brano <small>segue la struttura</small>
            </button>
          </div>

          <div className="barra-brano">
            {s.map((p, i) => (
              <button key={p.id} className={`blocco t-${p.tipo}${ora === i ? ' ora' : ''}`} style={{ flexGrow: p.battute }} onClick={() => suonaDa(inizi[i])} aria-label={`Suona da ${nomi[i]}`}>
                <span>{p.battute >= 8 ? CORTO[p.tipo] : CORTO[p.tipo][0]}</span>
              </button>
            ))}
            {battutaOra != null && <span className="testina" style={{ left: `${(battutaOra / tot) * 100}%` }} aria-hidden="true" />}
          </div>
          <p className="nota-bozza">Tocca un blocco per sentire il brano da lì.</p>

          <ul className="lista-parti">
            {s.map((p, i) => (
              <li key={p.id}>
                <button className={`parte-riga${ora === i ? ' ora' : ''}`} onClick={() => setFoglio(i)}>
                  <span className="parte-nome">{nomi[i]}</span>
                  <span className="parte-suona">
                    {voci.map((x) => (
                      <span key={x.id} className={p.suona[x.id] ? 'on' : ''}>
                        {CORTE[x.id]}
                      </span>
                    ))}
                  </span>
                  <span className="parte-battute">{p.battute}</span>
                </button>
              </li>
            ))}
          </ul>
          <button className="groove-tasto aggiungi-parte" onClick={() => setFoglio('aggiungi')} disabled={!ciSta(s, 4)}>
            Aggiungi una parte
          </button>
          {!ciSta(s, 4) && <p className="nota-bozza">Il brano è al massimo: {MAX_BATTUTE} battute.</p>}
        </>
      )}

      <Foglio aperto={foglio === 'aggiungi'} onChiudi={() => setFoglio(null)} titolo="Aggiungi una parte">
        {TIPI.map((t) => (
          <button
            key={t.id}
            className="foglio-voce"
            disabled={!ciSta(s, t.battute)}
            onClick={() => {
              setFoglio(null);
              metti((st) => [...st, nuovaParte(t.id)]);
              if (!s.length) cambiaModo('brano');
            }}
          >
            {t.nome} · {t.battute} battute
          </button>
        ))}
      </Foglio>

      <Foglio aperto={!!parte} onChiudi={() => setFoglio(null)} titolo={parte ? nomi[foglio] : ''}>
        {parte && (
          <div className="foglio-parte">
            <span className="etichetta">Tipo</span>
            <div className="scelte">
              {TIPI.map((t) => (
                <button
                  key={t.id}
                  className={`groove-tasto${parte.tipo === t.id ? ' scelto' : ''}`}
                  aria-pressed={parte.tipo === t.id}
                  onClick={() => {
                    if (parte.tipo === t.id) return;
                    const n = nuovaParte(t.id);
                    if (!ciSta(s, n.battute - parte.battute)) n.battute = parte.battute;
                    aggiorna(foglio, { tipo: n.tipo, battute: n.battute, suona: n.suona });
                  }}
                >
                  {t.nome}
                </button>
              ))}
            </div>
            <span className="etichetta">Battute</span>
            <div className="scelte">
              {MISURE.map((m) => (
                <button key={m} className={`groove-tasto${parte.battute === m ? ' scelto' : ''}`} aria-pressed={parte.battute === m} disabled={!ciSta(s, m - parte.battute)} onClick={() => aggiorna(foglio, { battute: m })}>
                  {m}
                </button>
              ))}
            </div>
            <span className="etichetta">Cosa suona</span>
            <div className="scelte">
              {voci.map((x) => (
                <button key={x.id} className={`groove-tasto${parte.suona[x.id] ? ' scelto' : ''}`} aria-pressed={parte.suona[x.id]} onClick={() => aggiorna(foglio, { suona: { ...parte.suona, [x.id]: !parte.suona[x.id] } })}>
                  {x.nome}
                </button>
              ))}
            </div>
            <button
              className="foglio-voce"
              onClick={() => {
                suonaDa(inizi[foglio]);
                setFoglio(null);
              }}
            >
              Suona da qui
            </button>
            <button
              className="foglio-voce"
              disabled={!ciSta(s, parte.battute)}
              onClick={() => {
                metti((st) => duplicaParte(st, foglio));
                setFoglio(foglio + 1);
              }}
            >
              Duplica
            </button>
            <button
              className="foglio-voce"
              disabled={foglio === 0}
              onClick={() => {
                metti((st) => spostaParte(st, foglio, -1));
                setFoglio(foglio - 1);
              }}
            >
              Sposta prima
            </button>
            <button
              className="foglio-voce"
              disabled={foglio === s.length - 1}
              onClick={() => {
                metti((st) => spostaParte(st, foglio, 1));
                setFoglio(foglio + 1);
              }}
            >
              Sposta dopo
            </button>
            <button
              className="foglio-voce pericolo"
              onClick={() => {
                const i = foglio;
                setFoglio(null);
                metti((st) => togliParte(st, i));
              }}
            >
              Togli {tipo(parte.tipo).nome.toLowerCase()}
            </button>
            <p className="foglio-nota">Se sbagli, torni indietro con la freccia in alto.</p>
          </div>
        )}
      </Foglio>
    </section>
  );
}
