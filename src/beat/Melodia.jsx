// Melodia della bozza: due ottave della scala, una battuta alla volta (giro di 4), e il mix delle parti.
import { useState } from 'react';
import { BATTUTE, STRUMENTI, PARTI, RIGHE_MELODIA, nomeAccordo, notaMelodia, nomeMelodia, cambia808 } from '../lib/armonia.js';
import { PASSI } from '../lib/bozza.js';

const RIGHE = Array.from({ length: RIGHE_MELODIA }, (_, i) => RIGHE_MELODIA - 1 - i); // in alto le note alte

export function Melodia({ b, cambia, motore, giroOra }) {
  const [battuta, setBattuta] = useState(0);
  const battutaOra = giroOra == null ? null : Math.floor(giroOra / PASSI);
  const passoOra = giroOra != null && battutaOra === battuta ? giroOra % PASSI : null;

  function tocca(passo, r) {
    const g = battuta * PASSI + passo;
    const mette = b.melodia[g] !== r;
    cambia((p) => ({ melodia: cambia808(p.melodia, g, r) })); // stessa regola dell'808: una nota per passo
    if (mette && !motore.current.inRiproduzione) {
      const m = motore.current;
      m.sblocca().then(() => m.provaNota(b.suonoMelodia, notaMelodia(b.tonalita, r)));
    }
  }

  return (
    <section className="armonia" aria-label="Melodia">
      <div className="armonia-testa">
        <span className="etichetta">Melodia</span>
        <span className="nota-tonalita">in {b.tonalita}</span>
      </div>
      <div className="groove-lista strumenti">
        {STRUMENTI.map((s) => (
          <button key={s.id} className={`groove-tasto${b.suonoMelodia === s.id ? ' scelto' : ''}`} aria-pressed={b.suonoMelodia === s.id} onClick={() => cambia(() => ({ suonoMelodia: s.id }))}>
            {s.nome}
          </button>
        ))}
      </div>
      <div className="battute" role="tablist" aria-label="Battuta della melodia">
        {Array.from({ length: BATTUTE }, (_, i) => (
          <button key={i} role="tab" aria-selected={battuta === i} className={`battuta-tasto${battuta === i ? ' scelto' : ''}${battutaOra === i ? ' ora' : ''}`} onClick={() => setBattuta(i)}>
            {i + 1}
            {b.accordi[i] != null && <small>{nomeAccordo(b.tonalita, b.accordi[i])}</small>}
          </button>
        ))}
      </div>
      <div className="griglia griglia-808 griglia-melodia" role="grid" aria-label={`Melodia, battuta ${battuta + 1}`}>
        {RIGHE.map((r) => (
          <div key={r} className={`griglia-riga${r % 7 === 0 ? ' tonica' : ''}`} role="row">
            <span className="griglia-nome">{nomeMelodia(b.tonalita, r)}</span>
            <div className="griglia-passi">
              {Array.from({ length: PASSI }, (_, i) => {
                const on = b.melodia[battuta * PASSI + i] === r;
                return (
                  <button
                    key={i}
                    role="gridcell"
                    className={`passo${on ? ' on' : ''}${i % 4 === 0 ? ' tempo' : ''}${passoOra === i ? ' ora' : ''}`}
                    aria-label={`Melodia ${nomeMelodia(b.tonalita, r)}, passo ${i + 1}${on ? ', acceso' : ''}`}
                    aria-pressed={on}
                    onClick={() => tocca(i, r)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="nota-bozza">Solo note della tonalità: non si stona. Ogni nota dura fino alla dopo, al massimo un quarto.</p>
    </section>
  );
}

export function Mix({ b, cambia }) {
  const [nuovo, setNuovo] = useState(true);
  return (
    <section className="armonia mix-bozza" aria-label="Mix">
      <span className="etichetta">Mix</span>
      {PARTI.filter((p) => p.id !== 'sample' || b.sample).map((p) => (
        <label key={p.id} className="swing">
          <span className="mix-nome">{p.nome}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={b.mix[p.id]}
            onPointerDown={() => setNuovo(true)}
            onChange={(e) => {
              // un trascinamento = un solo passo di Annulla
              cambia((x) => ({ mix: { ...x.mix, [p.id]: Number(e.target.value) } }), nuovo);
              setNuovo(false);
            }}
          />
          <span className="swing-valore">{b.mix[p.id] ? b.mix[p.id] : 'off'}</span>
        </label>
      ))}
    </section>
  );
}
