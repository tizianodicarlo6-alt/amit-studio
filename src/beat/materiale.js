// Sample e suoni propri dei pad: dai file (o dal microfono) ai campioni pronti da suonare.
// Qui c'è la parte che usa il browser (decodifica, registrazione); la logica pura sta in src/lib/sample.js.
import { leggiAudio, nuovoAudioSample } from '../db/db.js';
import { encodeWav, peakOf } from '../lib/wav.js';
import { tagliaInizio, normalizza, battuteDelLoop, adattaLoop as adattaQui, tagliaRegistrazione, colpoProprio, nomeDaFile } from '../lib/sample.js';
import { DEFAULT_LAT } from '../studio/voices.js';

export const DURATA_MAX_FILE = 30; // secondi: un sample è un giro corto, non un pezzo intero
const PESO_MAX_FILE = 12 * 1024 * 1024; // oltre, è una canzone intera: decodificarla può chiudere Safari

/** Un file audio → campioni mono { dati, sr }. */
export async function decodifica(blob) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Off(1, 1, 44100);
  const dati = await blob.arrayBuffer();
  const buf = await new Promise((ok, ko) => {
    const p = ctx.decodeAudioData(dati, ok, ko); // Safari vecchio vuole le funzioni, quello nuovo la promessa
    if (p && p.then) p.then(ok, ko);
  });
  if (buf.numberOfChannels === 1) return { dati: new Float32Array(buf.getChannelData(0)), sr: buf.sampleRate };
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += ch[i] / buf.numberOfChannels;
  }
  return { dati: mono, sr: buf.sampleRate };
}

const salvaWav = (dati, sr) => nuovoAudioSample(encodeWav([dati], sr), 'audio/wav');

/** Un file scelto dal telefono → sample della bozza (senza silenzio prima, volume giusto, battute riconosciute). */
export async function sampleDaFile(file, bpmBozza) {
  if (file.size > PESO_MAX_FILE) throw new Error('lungo');
  const { dati, sr } = await decodifica(file);
  if (dati.length / sr > DURATA_MAX_FILE) throw new Error('lungo');
  if (peakOf(dati) < 0.001) throw new Error('muto');
  const x = normalizza(tagliaInizio(dati, sr));
  const { battute, bpmOrigine } = battuteDelLoop(x, sr, bpmBozza);
  const audioId = await salvaWav(x, sr);
  return { audioId, nome: nomeDaFile(file.name), battute, semitoni: 0, bpmOrigine };
}

/** Un file scelto dal telefono → suono proprio di un pad. */
export async function padDaFile(file) {
  if (file.size > PESO_MAX_FILE) throw new Error('lungo');
  const { dati, sr } = await decodifica(file);
  if (peakOf(dati) < 0.001) throw new Error('muto');
  const audioId = await salvaWav(colpoProprio(dati, sr), sr);
  return { audioId, nome: nomeDaFile(file.name) };
}

/** Ritardo tra il suono che esce dal telefono e il microfono (misurato nello Studio, se l'hai fatto). */
export function ritardoAltoparlante() {
  try {
    const v = JSON.parse(localStorage.getItem('amit.studio.lat.speaker'));
    return v != null ? v / 1000 : DEFAULT_LAT.speaker;
  } catch {
    return DEFAULT_LAT.speaker;
  }
}

/** Click del metronomo per `battute` battute (più forte sul primo battito). */
export function click(bpm, battute, sr = 44100) {
  const battito = 60 / bpm;
  const x = new Float32Array(Math.ceil(battute * 4 * battito * sr));
  for (let k = 0; k < battute * 4; k++) {
    const a = Math.floor(k * battito * sr);
    const f = k % 4 === 0 ? 1600 : 1100;
    for (let i = 0; i < sr * 0.04 && a + i < x.length; i++) x[a + i] = Math.sin((2 * Math.PI * f * i) / sr) * Math.exp(-i / (sr * 0.008)) * 0.5;
  }
  const b = new AudioBuffer({ length: x.length, sampleRate: sr, numberOfChannels: 1 });
  b.copyToChannel(x, 0);
  return b;
}

/** Registrazione col microfono sopra il click (dalla stanza Studio) → giro di `battute` battute già tagliato. */
export async function sampleDaRegistrazione(r, { bpm, battute }) {
  const inizio = -r.offset + ritardoAltoparlante(); // dove cade la battuta 1 nella registrazione
  const x = normalizza(tagliaRegistrazione(r.samples, r.sr, { inizio, bpm, battute }));
  if (peakOf(x) < 0.01) throw new Error('muto');
  const audioId = await salvaWav(x, r.sr);
  return { audioId, nome: 'Registrazione', battute, semitoni: 0, bpmOrigine: bpm };
}

/** Registrazione breve col microfono → suono proprio di un pad. */
export async function padDaRegistrazione(r) {
  if (peakOf(r.samples) < 0.01) throw new Error('muto');
  const audioId = await salvaWav(colpoProprio(r.samples, r.sr), r.sr);
  return { audioId, nome: 'Registrato' };
}

// Decodifiche già fatte (audioId → { dati, sr }), per non rifarle a ogni cambio di BPM.
const decodificati = new Map();
async function campioni(audioId) {
  if (!decodificati.has(audioId)) {
    const a = await leggiAudio(audioId);
    if (!a?.blob) throw new Error('manca');
    decodificati.set(audioId, await decodifica(a.blob));
    if (decodificati.size > 12) decodificati.delete(decodificati.keys().next().value);
  }
  return decodificati.get(audioId);
}

// Stirare e intonare è lento: si fa in un Worker, così il beat che suona non si interrompe.
let lavoratore = null;
let attesa = Promise.resolve();
function adattaLoop(dati, sr, opz) {
  try {
    if (!lavoratore) lavoratore = new Worker(new URL('../lib/sample.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return Promise.resolve(adattaQui(dati, sr, opz)); // senza Worker: qui (il beat può fare un salto)
  }
  // un lavoro alla volta: le risposte arrivano nell'ordine delle domande
  const lavoro = attesa.then(
    () =>
      new Promise((ok, ko) => {
        lavoratore.onmessage = (e) => (e.data.ok ? ok(e.data.dati) : ko(new Error(e.data.error)));
        lavoratore.onerror = (e) => {
          lavoratore = null;
          ko(new Error(e.message || 'worker'));
        };
        lavoratore.postMessage({ dati, sr, ...opz }); // copia: i campioni decodificati restano nella cache
      }),
  );
  attesa = lavoro.catch(() => {});
  return lavoro;
}

/** Il sample a tempo con la bozza: { dati, sr, battute, bpm } (lento: stira e intona). */
export async function preparaSample(sample, bpm) {
  const { dati, sr } = await campioni(sample.audioId);
  return { dati: await adattaLoop(dati, sr, { bpm, battute: sample.battute, semitoni: sample.semitoni }), sr, battute: sample.battute, bpm };
}

/** I suoni propri dei pad: { kick: { dati, sr } }; quelli che non si leggono restano di serie. */
export async function preparaPad(suoniPad) {
  const out = {};
  for (const [id, s] of Object.entries(suoniPad || {})) {
    try {
      out[id] = await campioni(s.audioId);
    } catch {
      /* resta il suono di serie */
    }
  }
  return out;
}

/** Il sample come file .wav da mandare al producer (a tempo con la bozza). */
export const wavDelSample = (m) => encodeWav([m.dati], m.sr);
