// Sample della bozza: un giro audio (da un file o registrato col microfono) che va a tempo e in tonalità da solo.
import { useState } from 'react';
import { BATTUTE_LOOP, SEMITONI_MAX } from '../lib/sample.js';
import { sampleDaFile, sampleDaRegistrazione, click, ritardoAltoparlante, DURATA_MAX_FILE } from './materiale.js';
import Foglio from '../components/Foglio.jsx';

const MESSAGGI = {
  lungo: `Il file è troppo lungo: per un sample serve un giro corto, fino a ${DURATA_MAX_FILE} secondi. Taglialo prima, per esempio con l'app File o con GarageBand.`,
  muto: 'Non si sente niente: riprova più vicino al telefono o con un altro file.',
};
const messaggio = (e, base) => MESSAGGI[e?.message] || (e?.message && e.message.length > 12 ? e.message : base);

export default function Sample({ b, cambia, registra, primaDiRegistrare, preparo, nuovoAudio }) {
  const [foglio, setFoglio] = useState(null); // 'aggiungi' | 'registra'
  const [battuteRec, setBattuteRec] = useState(2);
  const [lavoro, setLavoro] = useState(false);
  const [errore, setErrore] = useState('');
  const s = b.sample;
  const metti = (sample) => cambia(() => ({ sample }));
  const occupato = lavoro || registra.stato !== 'fermo';

  async function daFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    setFoglio(null);
    if (!f) return;
    setErrore('');
    setLavoro(true);
    try {
      const nuovo = await sampleDaFile(f, b.bpm);
      nuovoAudio(nuovo.audioId);
      metti(nuovo);
    } catch (err) {
      console.error(err);
      setErrore(messaggio(err, 'Non riesco a leggere questo file. Prova un mp3, un wav o un m4a.'));
    } finally {
      setLavoro(false);
    }
  }

  async function partiRegistrazione() {
    setFoglio(null);
    setErrore('');
    primaDiRegistrare();
    const durata = (battuteRec * 4 * 60) / b.bpm;
    try {
      const r = await registra.avvia({ beat: click(b.bpm, battuteRec), bpm: b.bpm, conteggio: 4, durata, coda: ritardoAltoparlante() + 0.1 });
      setLavoro(true);
      const nuovo = await sampleDaRegistrazione(r, { bpm: b.bpm, battute: battuteRec });
      nuovoAudio(nuovo.audioId);
      metti(nuovo);
    } catch (err) {
      console.error(err);
      setErrore(messaggio(err, 'La registrazione non è riuscita. Riprova.'));
    } finally {
      setLavoro(false);
    }
  }

  const durataBattuta = (4 * 60) / b.bpm;
  const battutaOra = Math.min(battuteRec, Math.floor(registra.posizione / durataBattuta) + 1);

  return (
    <section className="armonia sample" aria-label="Sample">
      <div className="armonia-testa">
        <span className="etichetta">Sample</span>
        {s && <span className="nota-tonalita sample-nome">{s.nome}</span>}
      </div>

      {registra.stato === 'conto' || registra.stato === 'registra' ? (
        <div className="registra-giro" aria-live="polite">
          <span className="registra-numero">{registra.stato === 'conto' ? registra.conto || '' : `${battutaOra}/${battuteRec}`}</span>
          <span className="nota-tonalita">{registra.stato === 'conto' ? 'Parte dopo il click' : 'Battuta'}</span>
          <button className="bozza-rec attivo" onClick={registra.ferma}>
            <span className="bozza-pallino" aria-hidden="true" /> Stop
          </button>
        </div>
      ) : !s ? (
        <>
          <p className="nota-struttura">Un giro di chitarra, di piano, un coro: lo carichi o lo registri, e va a tempo e in tonalità da solo.</p>
          <div className="groove-lista">
            <label className={`groove-tasto tasto-file${occupato ? ' spento' : ''}`}>
              Da un file
              <input type="file" accept="audio/*" onChange={daFile} disabled={occupato} />
            </label>
            <button className="groove-tasto" onClick={() => setFoglio('registra')} disabled={occupato}>
              Registra
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="nota-tonalita sample-info">
            {preparo || lavoro ? 'Preparo il sample…' : `Va a tempo a ${b.bpm} BPM${s.bpmOrigine && s.bpmOrigine !== b.bpm ? `, era a ${s.bpmOrigine}` : ''}.`}
          </p>
          <span className="etichetta">Battute del giro</span>
          <div className="scelte-riga">
            {BATTUTE_LOOP.map((n) => (
              <button key={n} className={`groove-tasto${s.battute === n ? ' scelto' : ''}`} aria-pressed={s.battute === n} onClick={() => metti({ ...s, battute: n })}>
                {n}
              </button>
            ))}
          </div>
          <span className="etichetta">Tono</span>
          <div className="scelte-riga tono">
            <button className="groove-tasto" aria-label="Mezzo tono sotto" disabled={s.semitoni <= -SEMITONI_MAX} onClick={() => metti({ ...s, semitoni: s.semitoni - 1 })}>
              −
            </button>
            <span className="tono-valore">{s.semitoni > 0 ? `+${s.semitoni}` : s.semitoni}</span>
            <button className="groove-tasto" aria-label="Mezzo tono sopra" disabled={s.semitoni >= SEMITONI_MAX} onClick={() => metti({ ...s, semitoni: s.semitoni + 1 })}>
              +
            </button>
          </div>
          <p className="nota-bozza">Se cambi tonalità della bozza, il sample la segue.</p>
          <div className="groove-lista">
            <button className="groove-tasto" onClick={() => setFoglio('aggiungi')} disabled={occupato}>
              Cambia sample
            </button>
            <button className="groove-tasto" onClick={() => metti(null)}>
              Togli il sample
            </button>
          </div>
        </>
      )}
      {errore && <p className="nota-errore">{errore}</p>}
      <p className="nota-bozza">Per un provino va bene tutto; se pubblichi il brano con un pezzo della canzone di qualcun altro, serve il suo permesso.</p>

      <Foglio aperto={foglio === 'aggiungi'} onChiudi={() => setFoglio(null)} titolo="Cambia sample">
        <label className="foglio-voce tasto-file">
          Da un file
          <input type="file" accept="audio/*" onChange={daFile} />
        </label>
        <button className="foglio-voce" onClick={() => setFoglio('registra')}>
          Registra
        </button>
      </Foglio>

      <Foglio aperto={foglio === 'registra'} onChiudi={() => setFoglio(null)} titolo="Registra un giro">
        <p className="foglio-nota">Partono 4 click, poi registri sopra il click. Si ferma da solo alla fine dell'ultima battuta.</p>
        <div className="scelte-riga centro">
          {[1, 2, 4].map((n) => (
            <button key={n} className={`groove-tasto${battuteRec === n ? ' scelto' : ''}`} aria-pressed={battuteRec === n} onClick={() => setBattuteRec(n)}>
              {n} {n === 1 ? 'battuta' : 'battute'}
            </button>
          ))}
        </div>
        <button className="foglio-voce" onClick={partiRegistrazione}>
          Parti a {b.bpm} BPM
        </button>
      </Foglio>
    </section>
  );
}
