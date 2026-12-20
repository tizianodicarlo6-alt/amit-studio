import { adattaLoop } from './sample.js';

// Gira in background: stirare e intonare il sample è lento, così il beat che suona non si interrompe.
self.onmessage = (e) => {
  const { dati, sr, bpm, battute, semitoni } = e.data;
  try {
    const out = adattaLoop(dati, sr, { bpm, battute, semitoni });
    self.postMessage({ ok: true, dati: out }, [out.buffer]);
  } catch (err) {
    self.postMessage({ ok: false, error: String(err?.message || err) });
  }
};
