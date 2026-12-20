// Motore della bozza di beat: suoni della batteria (generati, ripresi dalla V2 amit/src/features/bozza/synth.js),
// pad che suonano subito e loop a tempo preciso con l'orologio dell'audio.
// I 6 suoni si preparano UNA volta come audio pronto (OfflineAudioContext), poi si suonano senza calcoli.
import { SUONI, PASSI, durataPasso, colpiDelPasso, passoDaTempo, tempoPasso } from '../lib/bozza.js';
import { MAX_BATTUTE, battuteTotali, passoNelBrano } from '../lib/struttura.js';
import { BATTUTE, accordo, accordoTenuto, nota808, note808, notaMelodia, noteMelodia } from '../lib/armonia.js';

const PASSI_GIRO = BATTUTE * PASSI;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const DURATA_SUONO = 0.8; // secondi di audio per ogni colpo (l'open hat è il più lungo)
const AVANTI = 0.12; // quanto in anticipo si programmano i colpi
const OGNI = 25; // ogni quanti ms si controlla

function rumore(ctx) {
  const len = Math.floor(ctx.sampleRate);
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  let seme = 7;
  for (let i = 0; i < len; i++) {
    seme = (seme * 16807) % 2147483647;
    d[i] = (seme / 2147483647) * 2 - 1;
  }
  return b;
}

function inviluppo(g, t, picco, attacco, decadimento, fondo = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, picco), t + Math.max(0.001, attacco));
  g.gain.exponentialRampToValueAtTime(fondo, t + attacco + decadimento);
}

function saturazione(ctx, quanto = 2) {
  const ws = ctx.createWaveShaper();
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) {
    const x = (i / 1023) * 2 - 1;
    c[i] = Math.tanh(quanto * x) / Math.tanh(quanto);
  }
  ws.curve = c;
  return ws;
}

function colpoDiRumore(ctx, out, noise, t, { type = 'highpass', freq = 1000, q = 0.7, peak = 0.5, decay = 0.1 }) {
  const n = ctx.createBufferSource();
  n.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  inviluppo(g, t, peak, 0.001, decay);
  n.connect(f).connect(g).connect(out);
  n.start(t, 0.1);
  n.stop(t + decay + 0.05);
}

const voci = {
  kick(ctx, out, t, noise) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.4);
    const g = ctx.createGain();
    inviluppo(g, t, 1.1, 0.002, 0.5);
    o.connect(g).connect(saturazione(ctx, 2.5)).connect(out);
    o.start(t);
    o.stop(t + 0.6);
    colpoDiRumore(ctx, out, noise, t, { freq: 2500, peak: 0.25, decay: 0.012 });
  },
  snare(ctx, out, t, noise) {
    colpoDiRumore(ctx, out, noise, t, { freq: 1200, peak: 0.6, decay: 0.22 });
    colpoDiRumore(ctx, out, noise, t, { type: 'bandpass', freq: 5000, q: 0.6, peak: 0.25, decay: 0.12 });
    for (const [f, a] of [
      [185, 0.45],
      [330, 0.25],
    ]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 1.2, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      const g = ctx.createGain();
      inviluppo(g, t, a, 0.001, 0.1);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.15);
    }
  },
  clap(ctx, out, t, noise) {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    for (const d of [0, 0.01, 0.021]) {
      g.gain.setValueAtTime(0.8, t + d);
      g.gain.exponentialRampToValueAtTime(0.06, t + d + 0.008);
    }
    g.gain.setValueAtTime(0.7, t + 0.031);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    n.connect(bp).connect(g).connect(out);
    n.start(t, 0.2);
    n.stop(t + 0.35);
  },
  hat(ctx, out, t, noise, aperto = false) {
    // come la TR-808: sei onde quadre "stonate" tra loro, filtrate in alto
    const mix = ctx.createGain();
    mix.gain.value = 0.18;
    const oscs = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f * 1.7;
      o.connect(mix);
      return o;
    });
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 10000;
    bp.Q.value = 0.8;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    const dec = aperto ? 0.38 : 0.05;
    inviluppo(g, t, aperto ? 0.55 : 0.6, 0.001, dec);
    mix.connect(bp).connect(hp).connect(g).connect(out);
    oscs.forEach((o) => {
      o.start(t);
      o.stop(t + dec + 0.05);
    });
    colpoDiRumore(ctx, out, noise, t, { freq: 9000, peak: 0.08, decay: dec * 0.6 });
  },
  ohat(ctx, out, t, noise) {
    voci.hat(ctx, out, t, noise, true);
  },
  perc(ctx, out, t, noise) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1750, t);
    o.frequency.exponentialRampToValueAtTime(1200, t + 0.02);
    const g = ctx.createGain();
    inviluppo(g, t, 0.45, 0.001, 0.05);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.08);
    colpoDiRumore(ctx, out, noise, t, { type: 'bandpass', freq: 3000, q: 2, peak: 0.2, decay: 0.03 });
  },
};

/** L'uscita di una parte (batteria, accordi, 808, melodia) verso `out`: creata una volta sola, poi cambia solo il volume. */
const uscite = new WeakMap();
function uscitaParte(ctx, out, parte, vol) {
  let m = uscite.get(out);
  if (!m) uscite.set(out, (m = {}));
  if (!m[parte]) {
    m[parte] = ctx.createGain();
    m[parte].connect(out);
  }
  if (m[parte].gain.value !== vol) m[parte].gain.value = vol;
  return m[parte];
}

/** Un'uscita col volume della parte (0-1); a 1 è l'uscita stessa. */
function conVolume(ctx, out, vol) {
  if (vol === 1) return out;
  const g = ctx.createGain();
  g.gain.value = vol;
  g.connect(out);
  return g;
}

// 808: attacco che scende di un'ottava (il "punch"), coda lunga, un filo di distorsione
function suona808(ctx, uscita, midi, t, durata, vol = 1) {
  const out = conVolume(ctx, uscita, vol);
  const f = hz(midi);
  const fine = t + durata;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(f * 2, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
  const pre = ctx.createGain();
  pre.gain.value = 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.75, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.55, t + Math.min(durata, 0.25));
  g.gain.setTargetAtTime(0.0001, fine, 0.06);
  o.connect(pre).connect(saturazione(ctx, 2.8)).connect(g).connect(out);
  o.start(t);
  o.stop(fine + 0.4);
}

function suonaNota(ctx, uscita, strumento, midi, t, durata, vol = 1) {
  const out = conVolume(ctx, uscita, vol);
  const f = hz(midi);
  const fine = t + durata;
  const g = ctx.createGain();
  g.connect(out);
  if (strumento === 'piano') {
    const parti = [1, 2, 3, 4, 5, 6].map((h) => {
      const o = ctx.createOscillator();
      o.frequency.value = f * h * (1 + 0.0004 * h * h);
      const og = ctx.createGain();
      const amp = 0.5 / Math.pow(h, 1.3);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(amp, t + 0.004);
      og.gain.exponentialRampToValueAtTime(amp * 0.25, t + 0.15 + 0.9 / h);
      og.gain.setTargetAtTime(0.0001, fine, 0.09);
      o.connect(og).connect(g);
      return o;
    });
    g.gain.value = 0.55;
    parti.forEach((o) => {
      o.start(t);
      o.stop(fine + 0.5);
    });
  } else if (strumento === 'pluck') {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.25);
    o.connect(lp).connect(g);
    inviluppo(g, t, 0.3, 0.003, Math.min(0.6, durata + 0.2));
    o.start(t);
    o.stop(fine + 0.6);
  } else if (strumento === 'campane') {
    const car = ctx.createOscillator();
    car.frequency.value = f * 2;
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 7;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 4.4, t);
    mg.gain.exponentialRampToValueAtTime(1, t + 1.2);
    mod.connect(mg).connect(car.frequency);
    car.connect(g);
    inviluppo(g, t, 0.18, 0.002, Math.min(2, durata + 0.6));
    [car, mod].forEach((o) => {
      o.start(t);
      o.stop(fine + 1.2);
    });
  } else {
    // pad: tre seghe leggermente stonate, filtrate, che entrano piano
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    lp.connect(g);
    const voci = [-9, 0, 9].map((d) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = d;
      const og = ctx.createGain();
      og.gain.value = 0.12;
      o.connect(og).connect(lp);
      return o;
    });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.25);
    g.gain.setTargetAtTime(0.0001, fine, 0.18);
    voci.forEach((o) => {
      o.start(t);
      o.stop(fine + 0.9);
    });
  }
}

/**
 * Programma un passo del giro (batteria + accordi + 808) all'istante inizio (senza swing).
 * Usata sia dal loop dal vivo sia dal "Usa come beat" (audio calcolato in anticipo).
 * suona: con la struttura del brano, le parti accese in questa parte ({ batteria, accordi, basso, melodia, sample }).
 * sample: { buffer, battute, bpm, battuta (quante battute dall'inizio del loop o della parte), out }.
 */
function programmaPasso(ctx, out, buffers, b, giro, inizio, outNote = out, suona = null, sample = null) {
  const passo = giro % PASSI;
  const battuta = Math.floor(giro / PASSI);
  const d = durataPasso(b.bpm);
  const t0 = inizio + (tempoPasso(passo, b.bpm, b.swing) - passo * d); // con lo swing
  const mix = b.mix || {};
  const vol = (p) => (mix[p] ?? 80) / 100;
  const on = (p) => vol(p) > 0 && (!suona || suona[p]);
  const outBatteria = uscitaParte(ctx, out, 'batteria', vol('batteria'));
  const outRullo = uscitaParte(ctx, outBatteria, 'rullo', 0.75);
  if (on('batteria'))
  for (const s of SUONI) {
    colpiDelPasso(b.passi[s.id][passo], passo, b.bpm, b.swing).forEach((t, k) => {
      const src = ctx.createBufferSource();
      src.buffer = buffers[s.id];
      const dest = k > 0 ? outRullo : outBatteria;
      src.connect(dest);
      src.start(Math.max(inizio + (t - passo * d), ctx.currentTime));
    });
  }
  // accordo a inizio battuta, per una battuta: una battuta vuota ripete quello di prima (accordoTenuto)
  const gr = passo === 0 && b.accordi ? accordoTenuto(b.accordi, battuta) : null;
  if (gr != null && on('accordi')) {
    for (const m of accordo(b.tonalita, gr)) suonaNota(ctx, uscitaParte(ctx, outNote, 'accordi', vol('accordi')), b.strumento, m, t0, PASSI * d - 0.02);
  }
  if (on('basso'))
    for (const n of b.note808 || note808(b.basso || [])) {
      if (n.passo === giro) suona808(ctx, uscitaParte(ctx, outNote, 'basso', vol('basso')), nota808(b.tonalita, n.riga), t0, n.durata * d - 0.01);
    }
  // sample: a ogni battuta il suo pezzo del loop (un loop di 2 battute suona la 1, la 2, la 1…)
  if (passo === 0 && sample?.buffer && sample.bpm === b.bpm && on('sample')) {
    const battuta = PASSI * d;
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.connect(uscitaParte(ctx, sample.out || out, 'sample', vol('sample')));
    const quando = Math.max(inizio, ctx.currentTime);
    const salto = quando - inizio; // partito in ritardo (raro): si salta quel pezzetto per restare a tempo
    src.start(quando, (sample.battuta % sample.battute) * battuta + salto, battuta - salto);
  }
  if (on('melodia'))
    for (const n of b.noteMelodia || noteMelodia(b.melodia || [])) {
      if (n.passo === giro) suonaNota(ctx, uscitaParte(ctx, outNote, 'melodia', vol('melodia')), b.suonoMelodia || 'piano', notaMelodia(b.tonalita, n.riga), t0, n.durata * d - 0.01);
    }
}

/** Accordo che deve suonare adesso a metà battuta (dopo un cambio): riparte dal passo giro per il tempo che resta. */
function riprendiAccordo(ctx, out, b, giro, inizio, suona = null) {
  if (suona && !suona.accordi) return;
  const passo = giro % PASSI;
  const g = accordoTenuto(b.accordi || [], Math.floor(giro / PASSI));
  if (g == null) return;
  const resta = (PASSI - passo) * durataPasso(b.bpm) - 0.02; // fino alla fine della battuta
  for (const m of accordo(b.tonalita, g)) suonaNota(ctx, out, b.strumento, m, inizio, resta, (b.mix?.accordi ?? 80) / 100);
}

/** Da campioni (Float32Array) a un AudioBuffer di questo ctx. */
function inBuffer(ctx, dati, sr) {
  const buf = ctx.createBuffer(1, dati.length, sr);
  buf.copyToChannel(dati, 0);
  return buf;
}

/**
 * Calcola l'audio della bozza (giri interi, con la coda finale): per "Usa come beat". Con brano: tutta la struttura.
 * materiale: { sample: { dati, sr, battute, bpm }, pad: { kick: { dati, sr } } } già preparati (sample a tempo, suoni propri).
 */
export async function calcolaBozza(b, giri = 8, sr = 44100, { brano = false, materiale = null } = {}) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const d = durataPasso(b.bpm);
  const conStruttura = brano && b.struttura?.length > 0;
  const passi = conStruttura ? Math.min(battuteTotali(b.struttura), MAX_BATTUTE) * PASSI : giri * PASSI_GIRO;
  const durata = passi * d;
  const ctx = new Off(1, Math.ceil(sr * (durata + 1)), sr); // mono: metà memoria sul telefono
  const buffers = Object.fromEntries(await Promise.all(SUONI.map(async (s) => [s.id, await preparaSuono(s.id, sr)])));
  for (const [id, p] of Object.entries(materiale?.pad || {})) if (b.suoniPad?.[id]) buffers[id] = inBuffer(ctx, p.dati, p.sr);
  const ms = materiale?.sample;
  const bufSample = ms && b.sample ? inBuffer(ctx, ms.dati, ms.sr) : null;
  const out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);
  const bb = { ...b, note808: note808(b.basso || []), noteMelodia: noteMelodia(b.melodia || []) };
  for (let i = 0; i < passi; i++) {
    const pb = conStruttura ? passoNelBrano(b.struttura, i) : null;
    const sample = bufSample ? { buffer: bufSample, battute: ms.battute, bpm: ms.bpm, battuta: pb ? pb.nellaParte : Math.floor(i / PASSI) } : null;
    programmaPasso(ctx, out, buffers, bb, pb ? pb.giro : i % PASSI_GIRO, i * d, out, pb?.suona, sample);
  }
  const pronto = ctx.startRendering();
  const audio = await (pronto && pronto.then ? pronto : new Promise((ok) => (ctx.oncomplete = (e) => ok(e.renderedBuffer))));
  return { audio, durata };
}

async function preparaSuono(id, sr) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Off(1, Math.ceil(sr * DURATA_SUONO), sr);
  voci[id](ctx, ctx.destination, 0, rumore(ctx));
  const pronto = ctx.startRendering();
  return pronto && pronto.then ? pronto : new Promise((ok) => (ctx.oncomplete = (e) => ok(e.renderedBuffer)));
}

export class MotoreBatteria {
  constructor() {
    this.ctx = null;
    this.suoni = null;
    this.timer = null;
    this.leggiBozza = null;
  }

  /** Da chiamare DENTRO un tocco: crea e sblocca l'audio (Safari lo vuole così). */
  sblocca() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // suona anche col tasto silenzioso
    } catch {
      /* non supportato */
    }
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx({ latencyHint: 'interactive' });
      this.uscita = this.ctx.createGain();
      this.uscita.gain.value = 0.8;
      this.uscita.connect(this.ctx.destination);
      this.pronti = Promise.all(SUONI.map((s) => preparaSuono(s.id, this.ctx.sampleRate))).then((buffers) => {
        this.suoni = Object.fromEntries(SUONI.map((s, i) => [s.id, buffers[i]]));
      });
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.pronti;
  }

  /** Ritardo tra "suona adesso" e il suono che esce davvero. */
  get ritardo() {
    return (this.ctx?.outputLatency || 0) + (this.ctx?.baseLatency || 0);
  }

  /**
   * Sample e suoni propri dei pad, già preparati dalla pagina: { sample: { dati, sr, battute, bpm } | null, pad: { kick: { dati, sr } } }.
   * Diventano AudioBuffer di questo motore (una volta sola per ogni oggetto).
   */
  impostaMateriale(m) {
    this.materiale = m;
  }

  /** I suoni dei pad: quelli di serie, con al posto loro i suoni propri. */
  suoniDeiPad() {
    const pad = this.materiale?.pad;
    if (!pad || !this.ctx || !this.suoni) return this.suoni;
    const out = { ...this.suoni };
    for (const [id, p] of Object.entries(pad)) out[id] = this.inBufferUnaVolta(p);
    return out;
  }

  inBufferUnaVolta(p) {
    if (!this.buffers) this.buffers = new WeakMap();
    if (!this.buffers.has(p)) this.buffers.set(p, inBuffer(this.ctx, p.dati, p.sr));
    return this.buffers.get(p);
  }

  suona(id, quando = 0, volume = 1) {
    if (!this.ctx || !this.suoni) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.suoniDeiPad()[id];
    let dest = this.uscita;
    if (volume !== 1) {
      dest = this.ctx.createGain();
      dest.gain.value = volume;
      dest.connect(this.uscita);
    }
    src.connect(dest);
    src.start(Math.max(quando, this.ctx.currentTime));
  }

  get inRiproduzione() {
    return !!this.timer;
  }

  /**
   * Fa partire il loop. leggiBozza() restituisce la bozza di adesso: le modifiche si sentono al giro dopo.
   * brano: segue la struttura (parti e cosa suona), partendo da daBattuta.
   */
  async avvia(leggiBozza, { brano = false, daBattuta = 0 } = {}) {
    await this.sblocca();
    this.ferma();
    this.leggiBozza = leggiBozza;
    this.brano = brano;
    this.assoluto = daBattuta * PASSI; // passo dall'inizio del brano
    this.inizioBrano = null;
    this.battuteBrano = 0;
    this.passo = 0;
    this.giro = 0; // passo dentro il giro di 4 battute (0-63)
    this.busSample = this.ctx.createGain(); // il sample ha un'uscita sua: con Stop si spegne subito
    this.busSample.connect(this.uscita);
    this.prossimo = this.ctx.currentTime + 0.06; // inizio (senza swing) del prossimo passo da programmare
    this.inizioGiro = this.prossimo;
    this.inizioCiclo = this.prossimo;
    this.timer = setInterval(() => this.programma(), OGNI);
    this.programma();
  }

  programma() {
    const b = this.leggiBozza();
    const d = durataPasso(b.bpm);
    // BPM cambiati mentre suona: l'inizio del giro si ricalcola, così griglia e REC restano sul passo giusto
    if (this.bpmGiro !== b.bpm) {
      this.inizioGiro = this.prossimo - this.passo * d;
      this.inizioCiclo = this.prossimo - this.giro * d;
      this.bpmGiro = b.bpm;
    }
    // accordi e 808 suonano su un'uscita a parte: se cambiano (o cambia il BPM), quelli già partiti sfumano subito
    if (!this.busNote || this.strutturaVista !== b.struttura || this.armoniaVista !== b.accordi || this.strumentoVisto !== b.strumento || this.tonalitaVista !== b.tonalita || this.bpmNote !== b.bpm) {
      this.sfumaNote();
      this.busNote = this.ctx.createGain();
      this.busNote.connect(this.uscita);
      this.armoniaVista = b.accordi;
      this.strutturaVista = b.struttura; // parte accesa o spenta mentre suona: si sente subito
      this.strumentoVisto = b.strumento;
      this.tonalitaVista = b.tonalita;
      this.bpmNote = b.bpm;
      this.suonoMelVisto = b.suonoMelodia;
      // a metà battuta l'accordo sfumato si riprende subito, dal passo dopo fino alla fine della sua durata
      this.riprendi = true;
    }
    if (this.bassoVisto !== b.basso) {
      this.bassoVisto = b.basso;
      this.note = note808(b.basso || []);
    }
    if (this.melodiaVista !== b.melodia) {
      this.melodiaVista = b.melodia;
      this.noteMel = noteMelodia(b.melodia || []);
    }
    const bb = { ...b, note808: this.note, noteMelodia: this.noteMel };
    const pad = this.suoniDeiPad();
    const ms = b.sample ? this.materiale?.sample : null;
    const bufSample = ms ? this.inBufferUnaVolta(ms) : null;
    while (this.prossimo < this.ctx.currentTime + AVANTI) {
      // nel brano il passo del giro viene dalla struttura: ogni parte riparte dalla prima battuta del giro
      const pb = this.brano && b.struttura?.length ? passoNelBrano(b.struttura, this.assoluto) : null;
      if (pb) {
        this.giro = pb.giro;
        this.inizioBrano = this.prossimo - this.assoluto * d;
        this.battuteBrano = battuteTotali(b.struttura);
      }
      if (this.passo === 0) this.inizioGiro = this.prossimo;
      if (this.giro === 0) this.inizioCiclo = this.prossimo;
      const sample = bufSample ? { buffer: bufSample, battute: ms.battute, bpm: ms.bpm, battuta: pb ? pb.nellaParte : Math.floor(this.assoluto / PASSI), out: this.busSample } : null;
      programmaPasso(this.ctx, this.uscita, pad, bb, this.giro, this.prossimo, this.busNote, pb?.suona, sample);
      if (this.riprendi) {
        this.riprendi = false;
        if (this.passo !== 0) riprendiAccordo(this.ctx, this.busNote, bb, this.giro, this.prossimo, pb?.suona);
      }
      this.prossimo += d;
      this.passo = (this.passo + 1) % PASSI;
      this.giro = (this.giro + 1) % PASSI_GIRO;
      this.assoluto++;
    }
  }

  /** Spegne in fretta accordi e 808 già programmati. */
  sfumaNote() {
    const bus = this.busNote;
    if (!bus || !this.ctx) return;
    const t = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0, t + 0.04);
    setTimeout(() => bus.disconnect(), 200);
    this.busNote = null;
  }

  ferma() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.sfumaNote();
    const bs = this.busSample;
    if (bs && this.ctx) {
      const t = this.ctx.currentTime;
      bs.gain.setValueAtTime(bs.gain.value, t);
      bs.gain.linearRampToValueAtTime(0, t + 0.04);
      setTimeout(() => bs.disconnect(), 200);
    }
    this.busSample = null;
  }

  /** Secondi dall'inizio del giro in corso, per quello che si SENTE adesso. */
  posizione(adesso = this.ctx?.currentTime || 0) {
    if (!this.timer) return null;
    return adesso - this.ritardo - this.inizioGiro;
  }

  /** Il passo che si sente adesso (per illuminare la griglia). */
  passoAttuale(bpm) {
    const pos = this.posizione();
    if (pos == null) return null;
    const d = durataPasso(bpm);
    return ((Math.floor(pos / d) % PASSI) + PASSI) % PASSI;
  }

  /** Nel brano: la battuta (da 0, con i decimali) che si sente adesso, per il puntino sulla barra del brano. */
  battutaDelBrano(bpm) {
    if (!this.timer || !this.brano || !this.battuteBrano || this.inizioBrano == null) return null;
    const pos = (this.ctx?.currentTime || 0) - this.ritardo - this.inizioBrano;
    const b = pos / (durataPasso(bpm) * PASSI);
    return ((b % this.battuteBrano) + this.battuteBrano) % this.battuteBrano;
  }

  /** Il passo del giro di 4 battute che si sente adesso (0-63), per l'808 e gli accordi. */
  passoDelGiro(bpm) {
    if (!this.timer) return null;
    const pos = (this.ctx?.currentTime || 0) - this.ritardo - this.inizioCiclo;
    const d = durataPasso(bpm);
    return ((Math.floor(pos / d) % PASSI_GIRO) + PASSI_GIRO) % PASSI_GIRO;
  }

  /** Prova di una nota (tocco sulla griglia dell'808 o su un accordo). */
  provaNota(cosa, midi) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    if (cosa === '808') suona808(this.ctx, this.uscita, midi, t, 0.45);
    else if (typeof midi === 'number') suonaNota(this.ctx, this.uscita, cosa, midi, t, 0.4);
    else for (const m of midi) suonaNota(this.ctx, this.uscita, cosa, m, t, 0.9);
  }

  /** Su quale passo cade un colpo dato adesso sui pad (il passo più vicino). */
  passoDelColpo(bpm, swing) {
    const pos = this.posizione();
    return pos == null ? null : passoDaTempo(pos, bpm, swing);
  }

  chiudi() {
    this.ferma();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.suoni = null;
    this.buffers = null; // gli AudioBuffer del sample e dei pad erano di questo ctx
  }
}
