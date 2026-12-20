// Motore della bozza di beat: suoni della batteria (generati, ripresi dalla V2 amit/src/features/bozza/synth.js),
// pad che suonano subito e loop a tempo preciso con l'orologio dell'audio.
// I 6 suoni si preparano UNA volta come audio pronto (OfflineAudioContext), poi si suonano senza calcoli.
import { SUONI, PASSI, durataPasso, colpiDelPasso, passoDaTempo } from '../lib/bozza.js';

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

  suona(id, quando = 0, volume = 1) {
    if (!this.ctx || !this.suoni) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.suoni[id];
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

  /** Fa partire il loop. leggiBozza() restituisce la bozza di adesso: le modifiche si sentono al giro dopo. */
  async avvia(leggiBozza) {
    await this.sblocca();
    this.ferma();
    this.leggiBozza = leggiBozza;
    this.passo = 0;
    this.prossimo = this.ctx.currentTime + 0.06; // inizio (senza swing) del prossimo passo da programmare
    this.inizioGiro = this.prossimo;
    this.timer = setInterval(() => this.programma(), OGNI);
    this.programma();
  }

  programma() {
    const b = this.leggiBozza();
    const d = durataPasso(b.bpm);
    // BPM cambiati mentre suona: l'inizio del giro si ricalcola, così griglia e REC restano sul passo giusto
    if (this.bpmGiro !== b.bpm) {
      this.inizioGiro = this.prossimo - this.passo * d;
      this.bpmGiro = b.bpm;
    }
    while (this.prossimo < this.ctx.currentTime + AVANTI) {
      if (this.passo === 0) this.inizioGiro = this.prossimo;
      for (const s of SUONI) {
        // colpiDelPasso dà i tempi dall'inizio del giro (con swing e rulli): tolgo l'inizio del passo
        colpiDelPasso(b.passi[s.id][this.passo], this.passo, b.bpm, b.swing).forEach((t, k) => {
          this.suona(s.id, this.prossimo + (t - this.passo * d), k > 0 ? 0.75 : 1);
        });
      }
      this.prossimo += d;
      this.passo = (this.passo + 1) % PASSI;
    }
  }

  ferma() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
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
  }
}
