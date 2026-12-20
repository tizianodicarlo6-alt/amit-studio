// Registrazione col microfono per la bozza (sample sopra il click, suoni propri dei pad).
// Usa il motore dello Studio, che sa registrare a tempo sull'iPhone; si ferma da solo dopo `durata` secondi.
import { useEffect, useRef, useState } from 'react';
import { StudioEngine } from '../studio/engine.js';
import { micErrorMessage } from '../components/useRecorder.js';

export function useRegistra() {
  const motore = useRef(null);
  const [stato, setStato] = useState('fermo'); // fermo | conto | registra | lavoro
  const [conto, setConto] = useState(0); // battiti che mancano durante il conteggio
  const [posizione, setPosizione] = useState(0); // secondi registrati
  const corsa = useRef(null); // { handle, fine, risolvi, rifiuta, raf }

  useEffect(() => {
    return () => {
      cancelAnimationFrame(corsa.current?.raf);
      motore.current?.dispose();
    };
  }, []);

  async function ferma() {
    const c = corsa.current;
    if (!c?.handle) return;
    corsa.current = null;
    cancelAnimationFrame(c.raf);
    setStato('lavoro');
    try {
      const r = await c.handle.stop();
      await motore.current.endMicSession();
      c.risolvi(r);
    } catch (e) {
      c.rifiuta(e);
    } finally {
      setStato('fermo');
    }
  }

  /** Va chiamata dentro un tocco. beat: AudioBuffer da sentire mentre registri (click) o null. */
  /** coda: secondi in più da registrare dopo la fine (il ritardo del telefono sposta la fine). */
  function avvia({ beat = null, bpm = 120, conteggio = 0, durata, coda = 0.15 }) {
    if (corsa.current) return Promise.reject(new Error('occupato'));
    if (!motore.current) motore.current = new StudioEngine();
    const e = motore.current;
    e.unlock(); // dentro il tocco (iPhone)
    setStato('conto');
    setPosizione(0);
    return new Promise((risolvi, rifiuta) => {
      const c = { risolvi, rifiuta, handle: null, raf: 0 };
      corsa.current = c;
      e.record({ beat, from: 0, countIn: conteggio, bpm, speaker: true })
        .then((h) => {
          c.handle = h;
          const giro = () => {
            const manca = e.countInLeft();
            const p = e.position() ?? 0;
            setConto(manca > 0.02 ? Math.ceil(manca / (60 / bpm)) : 0);
            setStato(manca > 0.02 ? 'conto' : 'registra');
            setPosizione(Math.max(0, p));
            if (p > durata + coda) ferma();
            else c.raf = requestAnimationFrame(giro);
          };
          c.raf = requestAnimationFrame(giro);
        })
        .catch(async (err) => {
          corsa.current = null;
          setStato('fermo');
          await e.endMicSession().catch(() => {});
          rifiuta(new Error(micErrorMessage(err)));
        });
    });
  }

  return { stato, conto, posizione, avvia, ferma };
}
