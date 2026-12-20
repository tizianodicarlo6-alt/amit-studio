// File MIDI della bozza per "Manda al producer": lo apre qualunque programma (FL Studio, Logic, Ableton).
// Tracce: Batteria (canale 10), Accordi, 808, Melodia. Con BPM, tonalità e 4/4. Logica pura, testata in midi.test.js.
// Ripreso dalla V2 (amit/src/features/bozza/midi.js).
import { SUONI, PASSI, normalizzaBozza } from './bozza.js';
import { battuteTotali, nomiParti, passoNelBrano } from './struttura.js';
import { BATTUTE, accordo, accordoTenuto, nota808, notaMelodia, note808, noteMelodia, scala } from './armonia.js';

const PPQ = 96; // tick per quarto
const PASSO = PPQ / 4; // un sedicesimo
const GM = { kick: 36, snare: 38, clap: 39, hat: 42, ohat: 46, perc: 37 }; // note General MIDI della batteria

function lunghezzaVariabile(n) {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
}
const testo = (s) => [...new TextEncoder().encode(s)];

function traccia(eventi, nome) {
  // a parità di tempo prima i "note off"
  const ordinati = [...eventi].sort((a, b) => a.tick - b.tick || (a.off ? -1 : 0) - (b.off ? -1 : 0));
  const corpo = [0x00, 0xff, 0x03, ...lunghezzaVariabile(testo(nome).length), ...testo(nome)];
  let ultimo = 0;
  for (const e of ordinati) {
    corpo.push(...lunghezzaVariabile(e.tick - ultimo), ...e.dati);
    ultimo = e.tick;
  }
  corpo.push(0x00, 0xff, 0x2f, 0x00);
  const n = corpo.length;
  return [...testo('MTrk'), (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255, ...corpo];
}

const nota = (canale, altezza, tick, durata, forza = 100) => [
  { tick, dati: [0x90 | canale, altezza, forza] },
  { tick: tick + Math.max(1, durata), dati: [0x80 | canale, altezza, 0], off: true },
];

/** Diesis/bemolle in chiave (−7…+7) della tonalità. */
export function armatura(t) {
  const { radice, minore } = scala(t);
  const relativa = minore ? (radice + 3) % 12 : radice;
  const SF = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
  return { sf: SF[relativa], minore };
}

/**
 * Il file MIDI (Uint8Array) con `giri` ripetizioni del giro di 4 battute;
 * con brano: true e una struttura, tutto il brano, con il nome di ogni parte come segnaposto.
 */
export function creaMidi(grezza, giri = 2, { brano = false } = {}) {
  const b = normalizzaBozza(grezza);
  const usPerQuarto = Math.round(60000000 / b.bpm);
  const { sf, minore } = armatura(b.tonalita);
  const meta = [
    { tick: 0, dati: [0xff, 0x51, 0x03, (usPerQuarto >> 16) & 255, (usPerQuarto >> 8) & 255, usPerQuarto & 255] },
    { tick: 0, dati: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] },
    { tick: 0, dati: [0xff, 0x59, 0x02, sf & 255, minore ? 1 : 0] },
  ];
  const swing = (p) => (p % 2 === 1 ? Math.round((b.swing / 100) * PASSO * 0.5) : 0);
  const batteria = [];
  const accordi = [];
  const basso = [];
  const melodia = [];
  const conStruttura = brano && b.struttura.length > 0;
  const totale = conStruttura ? battuteTotali(b.struttura) : giri * BATTUTE;
  const nomi = conStruttura ? nomiParti(b.struttura) : [];
  const testoMeta = (tipo, s) => ({ tick: 0, dati: [0xff, tipo, ...lunghezzaVariabile(testo(s).length), ...testo(s)] });
  const segni = [];
  const n808 = note808(b.basso);
  const nMel = noteMelodia(b.melodia);
  for (let B = 0; B < totale; B++) {
    // la battuta del giro da suonare e cosa suona (con la struttura ogni parte riparte dal giro)
    const pb = conStruttura ? passoNelBrano(b.struttura, B * PASSI) : null;
    const bt = pb ? Math.floor(pb.giro / PASSI) : B % BATTUTE;
    const on = (parte) => b.mix[parte] > 0 && (!pb || pb.suona[parte]); // spente nel Mix o nella parte: non vanno nel file
    const base = B * PASSI * PASSO;
    if (pb && (B === 0 || passoNelBrano(b.struttura, (B - 1) * PASSI).indice !== pb.indice)) segni.push({ ...testoMeta(0x06, nomi[pb.indice]), tick: base });
    for (let p = 0; p < PASSI; p++) {
      if (on('batteria'))
      for (const s of SUONI) {
        const v = b.passi[s.id][p];
        if (!v) continue;
        for (let k = 0; k < v; k++) batteria.push(...nota(9, GM[s.id], base + p * PASSO + swing(p) + Math.round((k * PASSO) / v), Math.round(PASSO / v / 2), k ? 80 : 105));
      }
    }
    const gr = accordoTenuto(b.accordi, bt); // come nell'audio: la battuta vuota tiene l'accordo
    if (gr != null && on('accordi')) for (const m of accordo(b.tonalita, gr)) accordi.push(...nota(1, m, base, PASSI * PASSO - 4, 80));
    // le note che partono in questa battuta del giro; con lo swing finiscono dove inizia (spostata) la successiva, mai dopo
    const tra = (n) => [base + (n.passo - bt * PASSI) * PASSO + swing(n.passo), (n.durata * PASSO + swing(n.passo + n.durata) - swing(n.passo)) - 2];
    const qui = (n) => Math.floor(n.passo / PASSI) === bt;
    if (on('basso')) for (const n of n808.filter(qui)) basso.push(...nota(2, nota808(b.tonalita, n.riga), ...tra(n), 110));
    if (on('melodia')) for (const n of nMel.filter(qui)) melodia.push(...nota(0, notaMelodia(b.tonalita, n.riga), ...tra(n), 100));
  }
  meta.push(...segni);
  const tracce = [traccia(meta, `${b.titolo || 'Bozza'} - ${b.bpm} BPM - ${b.tonalita}`), traccia(batteria, 'Batteria'), traccia(accordi, 'Accordi'), traccia(basso, '808'), traccia(melodia, 'Melodia')];
  const testa = [...testo('MThd'), 0, 0, 0, 6, 0, 1, 0, tracce.length, (PPQ >> 8) & 255, PPQ & 255];
  return new Uint8Array([...testa, ...tracce.flat()]);
}

/** Nome di file pulito per i file da mandare. */
export function nomeFile(titolo, bpm, tonalita) {
  const base = (titolo || 'bozza')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${base || 'bozza'}-${bpm}bpm-${tonalita.replace('#', 'diesis')}`;
}
