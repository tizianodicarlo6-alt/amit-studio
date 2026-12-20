// Armonia della bozza: tonalità, accordi (uno per battuta, giro di 4) e 808 con le note su una griglia per battuta.
import { useState } from 'react';
import { BATTUTE, TONALITA, STRUMENTI, nomeTonalita, nomeAccordo, giriPer, accordo, nota808, nome808, bassoDagliAccordi, cambia808 } from '../lib/armonia.js';
import { PASSI } from '../lib/bozza.js';
import Foglio from '../components/Foglio.jsx';
import { seguiTonalita } from '../lib/sample.js';

const RIGHE_808 = [7, 6, 5, 4, 3, 2, 1, 0]; // in alto le note alte

export default function Armonia({ b, cambia, motore, giroOra }) {
  const [foglio, setFoglio] = useState(null); // 'tonalita' | { battuta }
  const [battuta, setBattuta] = useState(0);
  const battutaOra = giroOra == null ? null : Math.floor(giroOra / PASSI);
  const passoOra = giroOra != null && battutaOra === battuta ? giroOra % PASSI : null;

  // Le prove di suono partono dal tocco (Safari vuole così); se i suoni non sono pronti, aspetta.
  function prova(cosa, midi) {
    const m = motore.current;
    m.sblocca().then(() => m.provaNota(cosa, midi));
  }

  function scegliAccordo(i, grado) {
    setFoglio(null);
    cambia((p) => ({ accordi: p.accordi.map((a, k) => (k === i ? grado : a)) }));
    if (grado != null) prova(b.strumento, accordo(b.tonalita, grado));
  }

  function tocca808(passo, riga) {
    const g = battuta * PASSI + passo;
    const mette = b.basso[g] !== riga;
    cambia((p) => ({ basso: cambia808(p.basso, g, riga) }));
    if (mette && !motore.current.inRiproduzione) prova('808', nota808(b.tonalita, riga));
  }

  return (
    <section className="armonia" aria-label="Accordi e 808">
      <div className="armonia-testa">
        <span className="etichetta">Accordi e 808</span>
        <button className="tonalita-tasto" onClick={() => setFoglio('tonalita')}>
          {b.tonalita} <small>{nomeTonalita(b.tonalita)}</small>
        </button>
      </div>

      <div className="accordi" role="group" aria-label="Accordi, uno per battuta">
        {b.accordi.map((g, i) => (
          <button key={i} className={`accordo${g != null ? ' on' : ''}${battutaOra === i ? ' ora' : ''}`} onClick={() => setFoglio({ battuta: i })} aria-label={`Battuta ${i + 1}: ${g != null ? nomeAccordo(b.tonalita, g) : 'nessun accordo'}`}>
            <small>{i + 1}</small>
            {g != null ? nomeAccordo(b.tonalita, g) : '—'}
          </button>
        ))}
      </div>

      <div className="groove-lista">
        {giriPer(b.tonalita).map((giro) => (
          <button key={giro.id} className="groove-tasto" onClick={() => cambia(() => ({ accordi: giro.gradi.slice(0, BATTUTE) }))}>
            {giro.nome}
          </button>
        ))}
      </div>

      <div className="groove-lista strumenti">
        {STRUMENTI.map((s) => (
          <button key={s.id} className={`groove-tasto${b.strumento === s.id ? ' scelto' : ''}`} aria-pressed={b.strumento === s.id} onClick={() => cambia(() => ({ strumento: s.id }))}>
            {s.nome}
          </button>
        ))}
      </div>

      <div className="testa-808">
        <span className="etichetta">808</span>
        <button className="groove-tasto" onClick={() => cambia((p) => ({ basso: bassoDagliAccordi(p.accordi, p.passi.kick) }))} disabled={b.accordi.every((a) => a == null)}>
          Segui gli accordi
        </button>
      </div>
      <div className="battute" role="tablist" aria-label="Battuta dell'808">
        {Array.from({ length: BATTUTE }, (_, i) => (
          <button key={i} role="tab" aria-selected={battuta === i} className={`battuta-tasto${battuta === i ? ' scelto' : ''}${battutaOra === i ? ' ora' : ''}`} onClick={() => setBattuta(i)}>
            {i + 1}
            {b.accordi[i] != null && <small>{nomeAccordo(b.tonalita, b.accordi[i])}</small>}
          </button>
        ))}
      </div>
      <div className="griglia griglia-808" role="grid" aria-label={`808, battuta ${battuta + 1}`}>
        {RIGHE_808.map((r) => (
          <div key={r} className="griglia-riga" role="row">
            <span className="griglia-nome">{nome808(b.tonalita, r)}</span>
            <div className="griglia-passi">
              {Array.from({ length: PASSI }, (_, i) => {
                const on = b.basso[battuta * PASSI + i] === r;
                return (
                  <button
                    key={i}
                    role="gridcell"
                    className={`passo${on ? ' on' : ''}${i % 4 === 0 ? ' tempo' : ''}${passoOra === i ? ' ora' : ''}`}
                    aria-label={`808 ${nome808(b.tonalita, r)}, passo ${i + 1}${on ? ', acceso' : ''}`}
                    aria-pressed={on}
                    onClick={() => tocca808(i, r)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="nota-bozza">Ogni nota dell'808 dura fino alla nota dopo.</p>

      <Foglio aperto={foglio === 'tonalita'} onChiudi={() => setFoglio(null)} titolo="Tonalità">
        <div className="tonalita-lista">
          {TONALITA.map((t) => (
            <button
              key={t}
              className={`tonalita-voce${b.tonalita === t ? ' scelto' : ''}`}
              onClick={() => {
                setFoglio(null);
                cambia((p) => ({ tonalita: t, ...(p.sample ? { sample: { ...p.sample, semitoni: seguiTonalita(p.sample.semitoni, p.tonalita, t) } } : {}) }));
              }}
            >
              {t}
              <small>{nomeTonalita(t)}</small>
            </button>
          ))}
        </div>
        <p className="foglio-nota">Accordi e 808 si spostano nella tonalità nuova.</p>
      </Foglio>
      <Foglio aperto={foglio?.battuta != null} onChiudi={() => setFoglio(null)} titolo={`Accordo della battuta ${(foglio?.battuta ?? 0) + 1}`}>
        <div className="tonalita-lista">
          {[0, 1, 2, 3, 4, 5, 6].map((g) => (
            <button key={g} className={`tonalita-voce${b.accordi[foglio?.battuta] === g ? ' scelto' : ''}`} onClick={() => scegliAccordo(foglio.battuta, g)}>
              {nomeAccordo(b.tonalita, g)}
            </button>
          ))}
          <button className="tonalita-voce" onClick={() => scegliAccordo(foglio.battuta, null)}>
            Nessuno
          </button>
        </div>
      </Foglio>
    </section>
  );
}
