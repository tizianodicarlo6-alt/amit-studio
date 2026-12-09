// Stanza Studio (a destra): lo studio della V2, rimesso in ordine.
// Barra come Logic (Play, Rec, display battuta/BPM/tonalità, Click, Testo), tracce Beat · Voce · Doppie · Adlib
// con M/S/R, take da spostare/tagliare/intonare, plug-in per canale, struttura del beat, ritardo del microfono,
// appunti e provino (nel pezzo o su File). Il motore audio è quello della V2 (src/studio/engine.js).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, aggiornaPezzo, nuovaTake, leggiAudio } from '../db/db.js';
import { importaBeat, scegliAudio } from '../db/beatDb.js';
import { titolo as titoloDi } from '../lib/testo.js';
import { sezioniDaTesto, daTake, canaliDi, nuovoCanale } from '../lib/studio.js';
import { computePeaks, toAnalysisSamples } from '../lib/audio.js';
import { detectAttack } from '../lib/analysis.js';
import { voicedBounds } from '../lib/wav.js';
import { buildTimeline, lineAt, nextBlockAfter, onBeatBefore, snapToBeat } from '../lib/timeline.js';
import { StudioEngine, takeToWav } from '../studio/engine.js';
import { buildVoices, takeLatency } from '../studio/voices.js';
import { dbToGain, normalizeStrip } from '../studio/fx.js';
import { formatTime } from '../studio/costanti.js';
import { updateTrack } from '../studio/dati.js';
import Teleprompter from '../studio/Teleprompter.jsx';
import MixEditor from '../studio/MixEditor.jsx';
import StudioSettings from '../studio/StudioSettings.jsx';
import StructureSheet from '../studio/StructureSheet.jsx';
import BeatTimeline from '../studio/BeatTimeline.jsx';
import EffectsSheet from '../studio/EffectsSheet.jsx';
import MixSheet from '../studio/MixSheet.jsx';
import StudioNotes from '../studio/StudioNotes.jsx';
import { micErrorMessage } from '../components/useRecorder.js';
import { usePref } from '../components/usePref.js';
import Pannello from '../components/Pannello.jsx';
import Foglio from '../components/Foglio.jsx';
import SceltaBeat from '../components/SceltaBeat.jsx';
import Icona from '../components/Icona.jsx';

const leggi = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const scrivi = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignorato */
  }
};

export default function StudioPage({ attiva, mostra }) {
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new StudioEngine();
  const engine = engineRef.current;

  // ---- il pezzo su cui lavori (si ricorda) ----
  const [scelto, setScelto] = useState(() => Number(leggi('amit.studio.pezzo')) || null);
  const pezzi = useLiveQuery(() => db.pezzi.orderBy('modificata').reverse().toArray(), []);
  const pezzo = useMemo(() => {
    if (!pezzi?.length) return null;
    return pezzi.find((p) => p.id === scelto) || pezzi.find((p) => p.beatId) || pezzi[0];
  }, [pezzi, scelto]);
  useEffect(() => {
    if (pezzo && pezzo.id !== scelto) {
      setScelto(pezzo.id);
      scrivi('amit.studio.pezzo', String(pezzo.id));
    }
  }, [pezzo, scelto]);
  const id = pezzo?.id ?? null;
  const beatId = pezzo?.beatId || null;
  const beat = useLiveQuery(() => (beatId ? db.beat.get(beatId).then((b) => b ?? null) : null), [beatId]);
  const righeTake = useLiveQuery(() => (id ? db.take.where('pezzoId').equals(id).sortBy('creata') : []), [id]);
  const takes = useMemo(() => (righeTake || []).map(daTake).reverse(), [righeTake]);
  const takesRef = useRef(takes);
  takesRef.current = takes;

  // il pezzo visto dagli strumenti della V2
  const track = useMemo(() => {
    if (!pezzo) return null;
    const st = { ...(pezzo.studio || {}) };
    if (st.attack == null && st.attacco != null) st.attack = st.attacco; // "Il testo parte qui" della versione di prima
    return { id: pezzo.id, title: titoloDi(pezzo), sections: sezioniDaTesto(pezzo.testo), bpm: pezzo.bpm, studio: st, studioNotes: pezzo.studioNotes };
  }, [pezzo]);

  const [beatBuf, setBeatBuf] = useState(null);
  const [beatPeaks, setBeatPeaks] = useState(null);
  const [autoAttack, setAutoAttack] = useState(0);
  const [beatError, setBeatError] = useState('');
  const [mode, setMode] = useState('idle'); // idle | starting | recording | saving | loading | playing
  const modeRef = useRef('idle');
  const [pos, setPos] = useState(0);
  const [pre, setPre] = useState(0);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [startPick, setStartPick] = useState(null);
  const [level, setLevel] = useState(0);
  const [clip, setClip] = useState(false);
  const silentSince = useRef(0);
  const [selectedLine, setSelectedLine] = useState(null);
  const [sheet, setSheet] = useState(null); // settings | structure | fx | chfx | mix | pezzo | beat | provino
  const [view, setView] = useState('mix'); // mix = le tracce, come Logic · rec = il testo mentre registri
  const [selCh, setSelCh] = useState('main');
  const autoBackRef = useRef(false);
  const mixRef = useRef({ mute: null, solo: [] });
  const [mixCh, setMixCh] = useState({ mute: {}, solo: [] });
  const [editTick, setEditTick] = useState(0);
  const playFromRef = useRef(null);
  const [sync, setSync] = useState(null);
  const recRef = useRef(null);
  const recPezzo = useRef(null);
  const recRoleRef = useRef('main');
  const nomeCanaleRef = useRef(() => 'Traccia');
  const headphonesRef = useRef(false);
  const rafRef = useRef(0);
  const attivaRef = useRef(attiva);
  attivaRef.current = attiva;

  // impostazioni salvate sul telefono
  const [countIn, setCountIn] = usePref('studio.countIn2', true);
  const [preRoll, setPreRoll] = usePref('studio.preRoll', 5);
  const [monitor, setMonitor] = usePref('studio.monitor', false);
  const [headphones, setHeadphones] = usePref('studio.headphones', true);
  const [latSpk, setLatSpk] = usePref('studio.lat.speaker', null);
  const [latHp, setLatHp] = usePref('studio.lat.headphones', null);
  const [recRole, setRecRole] = useState('main');
  const [beatVol, setBeatVol] = usePref('studio.beatVol', 0.8);
  const [voiceDb, setVoiceDb] = usePref('studio.voiceDb', 2);
  const [fontSize, setFontSize] = usePref('studio.fontSize', 24);

  nomeCanaleRef.current = (cid) => canaliDi(pezzo?.studio || {}, takesRef.current).find((c) => c.id === cid)?.nome || 'Traccia';
  const voiceGain = dbToGain(voiceDb);
  const duration = beatBuf?.duration || beat?.durata || 0;
  const lat = { speaker: latSpk != null ? latSpk / 1000 : undefined, headphones: latHp != null ? latHp / 1000 : undefined };
  const curMode = headphones ? 'headphones' : 'speaker';
  const curLatMs = Math.round(takeLatency({ mode: curMode }, lat) * 1000);
  const setCurLat = (ms) => (curMode === 'speaker' ? setLatSpk(ms) : setLatHp(ms));
  const bpm = Number(pezzo?.bpm) || Number(beat?.bpm) || 0;
  const beatDur = bpm ? 60 / bpm : 0.6;
  const barDur = beatDur * 4;

  // l'ultimo "studio" scritto: due tocchi veloci non si cancellano a vicenda
  const studioRef = useRef({ id: null, dati: null, letto: null });
  if (pezzo && (studioRef.current.id !== pezzo.id || studioRef.current.letto !== pezzo.studio)) {
    studioRef.current = { id: pezzo.id, dati: pezzo.studio || {}, letto: pezzo.studio };
  }
  const st = track?.studio || {};
  const fx = normalizeStrip(st.fx);
  const barsPerLine = st.barsPerLine ?? 1;
  const starts = st.starts || {};
  const attackAuto = st.attack == null && st.introBars == null;
  const attack = st.attack ?? (st.introBars != null ? st.introBars * barDur : autoAttack);
  const setTrackStudio = (changes) => {
    if (!id) return null;
    const nuovo = { fx, barsPerLine, ...studioRef.current.dati, ...changes };
    studioRef.current.dati = nuovo;
    return updateTrack(id, { studio: nuovo });
  };
  const ultimo = () => studioRef.current.dati || {};
  const canali = canaliDi(st, takes);
  const canaleValido = canali.some((c) => c.id === recRole) ? recRole : canali[0].id;
  const nomeCanale = (cid) => canali.find((c) => c.id === cid)?.nome || 'Traccia';
  const aggiungiCanale = () => {
    const n = nuovoCanale(canali);
    setTrackStudio({ canali: [...canali, n] });
    setRecRole(n.id);
    setSelCh(n.id);
  };
  const rinominaCanale = (cid, nome) => setTrackStudio({ canali: canali.map((c) => (c.id === cid ? { ...c, nome } : c)) });
  const eliminaCanale = (cid) => {
    const resto = canali.filter((c) => c.id !== cid);
    const ch = { ...(ultimo().channels || {}) };
    delete ch[cid];
    setTrackStudio({ canali: resto, channels: ch });
    setSelCh(resto[0].id);
    if (recRole === cid) setRecRole(resto[0].id);
  };
  const channels = st.channels || {};
  const chFx = (role) => normalizeStrip(channels[role]?.fx ?? st.fx);
  const setChannel = (role, c) => {
    const chs = ultimo().channels || {};
    setTrackStudio({ channels: { ...chs, [role]: { ...(chs[role] || {}), ...c } } });
    setEditTick((x) => x + 1);
  };
  if (track && !mixRef.current.mute) mixRef.current = { mute: Object.fromEntries(Object.entries(channels).filter(([, c]) => c.mute).map(([r]) => [r, true])), solo: [] };
  const audible = (role, ignoreSolo = false) => {
    const { mute, solo } = mixRef.current;
    if (!ignoreSolo && solo.length) return solo.includes(role);
    return !(mute || {})[role];
  };
  const fxCount = (role) => Object.values(chFx(role)).filter((x) => x.on).length;

  const timeline = useMemo(
    () => buildTimeline(track?.sections, { starts, attack, barDur, barsPerLine, snapBars: bpm ? 4 : 0, map: null, firstFromMap: false }),
    [track?.sections, starts, attack, barDur, barsPerLine, bpm],
  );
  const firstBlock = timeline.blocks[0];
  const autoStart = firstBlock ? Math.max(0, firstBlock.start - preRoll) : 0;
  const startAt = startPick ?? autoStart;

  const setModeBoth = (m) => {
    modeRef.current = m;
    setMode(m);
  };

  // cambio pezzo: si riparte puliti
  useEffect(() => {
    setStartPick(null);
    setSelectedLine(null);
    setPos(0);
    mixRef.current = { mute: null, solo: [] };
    setMixCh({ mute: {}, solo: [] });
    setView('mix');
  }, [id]);

  // carico il beat e trovo dove attacca
  useEffect(() => {
    let alive = true;
    setBeatBuf(null);
    setBeatPeaks(null);
    setBeatError('');
    if (!beat?.audioId) return undefined;
    (async () => {
      try {
        const rec = await leggiAudio(beat.audioId);
        if (!rec?.blob) throw new Error('manca');
        const buf = await engine.loadBuffer(beat.audioId, rec.blob);
        if (!alive) return;
        setBeatBuf(buf);
        setBeatPeaks(computePeaks(buf.getChannelData(0), Math.min(1600, Math.ceil(buf.duration * 8))));
        try {
          setAutoAttack(detectAttack(toAnalysisSamples(buf), 11025));
        } catch {
          setAutoAttack(0);
        }
      } catch {
        if (alive) setBeatError('Non riesco a caricare il file di questo beat.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [beat?.audioId, engine]);

  useEffect(() => {
    if (mode === 'idle' && autoBackRef.current) {
      autoBackRef.current = false;
      setView('mix');
    }
  }, [mode]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(''), 2400);
    return () => {
      clearTimeout(t);
    };
  }, [flash]);

  const loadTakeBuffer = async (take) => {
    if (engine.buffers.has(take.audioId)) return engine.buffers.get(take.audioId);
    const rec = await leggiAudio(take.audioId);
    if (!rec?.blob) throw new Error('Registrazione non trovata');
    return engine.loadBuffer(take.audioId, rec.blob);
  };

  const loadVoices = async ({ only = null, vGain = voiceGain, latOverride = lat, ignoreSolo = false } = {}) => {
    const list = only ? takes.filter((t) => only.includes(t.id)) : takes.filter((t) => t.included !== false && audible(t.role || 'main', ignoreSolo));
    const withBuf = await Promise.all(list.map(async (t) => ({ ...t, buffer: engine.pitched(t.audioId, await loadTakeBuffer(t), t.pitch || 0) })));
    return buildVoices(withBuf, { lat: latOverride, voiceGain: vGain, only }).map((v) => {
      const c = channels[v.role] || {};
      return { ...v, fx: chFx(v.role), gain: v.gain * dbToGain(c.db || 0), pan: c.pan ?? v.pan };
    });
  };

  const stopAll = useCallback(async () => {
    cancelAnimationFrame(rafRef.current);
    setSync(null);
    if (modeRef.current === 'saving') return; // sta già salvando: non interrompere
    if (modeRef.current === 'recording' && recRef.current) {
      setModeBoth('saving');
      const handle = recRef.current;
      recRef.current = null;
      try {
        const r = await handle.stop();
        setLevel(0);
        if (r.duration < 0.5) {
          await engine.endMicSession();
          setModeBoth('idle');
          return;
        }
        if (r.silent) {
          await engine.endMicSession();
          setError('La registrazione è muta: il microfono non ha preso niente. Controlla il permesso (Impostazioni, Safari, Microfono) e che le cuffie col microfono siano collegate bene, poi riprova.');
          setModeBoth('idle');
          return;
        }
        const blob = takeToWav(r.samples, r.sr);
        const bounds = voicedBounds(r.samples, r.sr);
        const saved = await nuovaTake({
          pezzoId: recPezzo.current,
          blob,
          offset: r.offset,
          durata: r.duration,
          sr: r.sr,
          ruolo: recRoleRef.current,
          modo: headphonesRef.current ? 'headphones' : 'speaker',
        });
        if (bounds) await db.take.update(saved.id, { voiceStart: bounds.start, voiceEnd: bounds.end });
        const ab = engine.ctx.createBuffer(1, r.samples.length, r.sr);
        ab.copyToChannel(r.samples, 0);
        engine.buffers.set(saved.audioId, ab);
        setFlash(`Take salvata su ${nomeCanaleRef.current(recRoleRef.current)}. Premi Play per sentirla.`);
      } catch (e) {
        setError(`Non sono riuscito a salvare la registrazione (${e?.message || e}).`);
      }
      await engine.endMicSession();
      setModeBoth('idle');
      return;
    }
    engine.stop();
    setModeBoth('idle');
  }, [engine]);

  const tick = useCallback(() => {
    const p = engine.position();
    if (p == null) return;
    setPos(p);
    setPre(engine.countInLeft());
    if (modeRef.current === 'recording') {
      const lv = engine.micLevel();
      setLevel((prev) => Math.max(lv, prev * 0.9));
      if (lv >= 0.98) setClip(true);
      if (lv > 0.0005) silentSince.current = 0;
      else if (!silentSince.current) silentSince.current = performance.now();
    }
    const end = engine.playing?.length ?? 0;
    if (p > end + 0.3) {
      stopAll();
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [engine, stopAll]);

  // se lasci lo Studio (scorri via o chiudi l'app) si ferma tutto; una take in corso si salva
  useEffect(() => {
    if (!attiva && modeRef.current !== 'idle') stopAll();
  }, [attiva, stopAll]);
  useEffect(() => {
    const via = () => {
      if (document.visibilityState === 'hidden' && modeRef.current !== 'idle') stopAll();
    };
    document.addEventListener('visibilitychange', via);
    return () => {
      document.removeEventListener('visibilitychange', via);
    };
  }, [stopAll]);
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (modeRef.current === 'recording') stopAll().finally(() => engine.dispose());
      else engine.dispose();
    };
  }, [engine, stopAll]);

  const onRec = async () => {
    if (modeRef.current === 'recording') return stopAll();
    if (modeRef.current !== 'idle' || !beatBuf || !id) return undefined;
    engine.unlock(); // dentro il tocco: necessario su iPhone
    setError('');
    setClip(false);
    setModeBoth('starting');
    recRoleRef.current = canaleValido;
    headphonesRef.current = headphones;
    recPezzo.current = id;
    try {
      silentSince.current = 0;
      // senti le altre tracce già registrate (non quella su cui registri)
      const guide = (await loadVoices({ ignoreSolo: true })).filter((v) => v.role !== canaleValido);
      if (modeRef.current !== 'starting' || !attivaRef.current) throw new Error('uscito');
      const from = countIn && bpm ? onBeatBefore(startAt, attack, beatDur) : startAt;
      const h = await engine.record({ beat: beatBuf, from, beatGain: beatVol, countIn: countIn && bpm ? 4 : 0, bpm, monitor: monitor && headphones, fx, speaker: !headphones, guide });
      if (modeRef.current !== 'starting' || !attivaRef.current) {
        await h.stop().catch(() => {});
        throw new Error('uscito');
      }
      recRef.current = h;
      setModeBoth('recording');
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      if (e?.message !== 'uscito') setError(micErrorMessage(e));
      await engine.endMicSession();
      setModeBoth('idle');
    }
    return undefined;
  };

  // riascolto col lettore normale dell'iPhone (suona anche col silenzioso)
  const playFrom = async (from, { only = null, fxId = fx, beatOnly = false, vGain = voiceGain, latOverride = lat } = {}) => {
    if (!beatBuf || !beat) return;
    cancelAnimationFrame(rafRef.current);
    engine.stop();
    engine.primePlayer(); // dentro il tocco
    setError('');
    setModeBoth('loading');
    try {
      const voices = beatOnly ? [] : await loadVoices({ only, vGain, latOverride });
      const beatOn = only || audible('beat');
      if (voices.length || !beatOn) {
        await engine.playMixMedia({ beat: beatBuf, voices, from, beatGain: beatOn ? beatVol : 0, bpm, fx: fxId });
      } else {
        await engine.playBeatMedia(beat.audioId, from, beatBuf.duration);
      }
      if (modeRef.current !== 'loading' || !attivaRef.current) {
        engine.stop();
        if (modeRef.current === 'loading') setModeBoth('idle');
        return;
      }
      setModeBoth('playing');
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setError(`Non riesco a riprodurre (${e?.message || e}). Tocca di nuovo Play.`);
      engine.stop();
      setModeBoth('idle');
    }
  };
  playFromRef.current = playFrom;

  const onEdited = () => setEditTick((x) => x + 1);
  const toggleCh = (role, kind) => {
    const cur = mixRef.current;
    const mute = { ...(cur.mute || {}) };
    let solo = cur.solo;
    if (kind === 'm') {
      mute[role] = !mute[role];
      const chs = ultimo().channels || {};
      setTrackStudio({ channels: { ...chs, [role]: { ...(chs[role] || {}), mute: mute[role] } } });
    } else solo = solo.includes(role) ? solo.filter((r) => r !== role) : [...solo, role];
    mixRef.current = { mute, solo };
    setMixCh({ mute, solo });
    if (modeRef.current === 'playing') playFrom(Math.max(0, engine.position() || 0));
  };
  useEffect(() => {
    if (!editTick || modeRef.current !== 'playing') return undefined;
    const t = setTimeout(() => playFromRef.current?.(Math.max(0, engine.position() || 0)), 150);
    return () => {
      clearTimeout(t);
    };
  }, [editTick, engine]);

  const onPlay = () => {
    if (modeRef.current === 'playing') return stopAll();
    if (modeRef.current !== 'idle') return undefined;
    return playFrom(startAt);
  };

  const onSeek = (t) => {
    if (modeRef.current === 'playing' && !sync) return playFrom(t);
    if (modeRef.current !== 'idle') return undefined;
    setStartPick(t);
    setPos(t);
    setSelectedLine(null);
    return undefined;
  };

  const onPickLine = (i) => {
    if (modeRef.current !== 'idle') return;
    const t = Math.max(0, timeline.lines[i].time - preRoll);
    setSelectedLine(i);
    setStartPick(t);
    setPos(t);
  };

  // mentre suona: tocco il nome di una sezione = "questa sezione parte adesso"
  const onMarkSection = (blockId) => {
    if (modeRef.current !== 'playing') return false;
    const p = Math.max(0, (engine.position() ?? 0) - 0.08);
    const isFirst = timeline.blocks[0]?.id === blockId;
    if (isFirst) {
      const next = { ...(ultimo().starts || {}) };
      delete next[blockId];
      setTrackStudio({ attack: Math.round(p * 100) / 100, starts: next, introBars: null });
    } else setTrackStudio({ starts: { ...(ultimo().starts || {}), [blockId]: snapToBeat(p, attack, beatDur) } });
    const b = timeline.blocks.find((x) => x.id === blockId);
    setFlash(`${b?.label} parte qui.`);
    return true;
  };

  const nudgeStart = (d) => {
    const t = Math.max(0, Math.min(duration - 1, startAt + d));
    setSelectedLine(null);
    setStartPick(t);
    setPos(t);
  };

  const nudgeLat = (d) => {
    const ms = Math.max(0, Math.min(600, curLatMs + d));
    setCurLat(ms);
    if (modeRef.current === 'playing') playFrom(Math.max(0, engine.position() || 0), { latOverride: { ...lat, [curMode]: ms / 1000 } });
  };

  const onCalibrate = async () => {
    if (modeRef.current !== 'idle') return;
    engine.unlock();
    setError('');
    setModeBoth('starting');
    setFlash('Misuro il ritardo: stai in silenzio 3 secondi.');
    try {
      const v = await engine.calibrate();
      if (v == null) setError('Misura non riuscita: alza il volume, stai in silenzio e riprova. Puoi anche regolare a orecchio.');
      else {
        setLatSpk(Math.round(v * 1000));
        setFlash(`Ritardo misurato: ${Math.round(v * 1000)} ms.`);
      }
    } catch (e) {
      setError(micErrorMessage(e));
    }
    await engine.endMicSession();
    setModeBoth('idle');
  };

  const changeFx = (strip) => {
    setTrackStudio({ fx: strip });
    if (modeRef.current === 'playing') playFrom(Math.max(0, engine.position() || 0), { fxId: strip });
  };

  // "Segna a orecchio": parte il beat, tocchi quando inizia ogni sezione
  const startSync = () => {
    if (!beatBuf || !timeline.blocks.length) return;
    setSync({ queue: timeline.blocks.map((b) => b.id), marked: 0 });
    setView('rec');
    playFrom(0, { beatOnly: true });
  };
  const markSync = () => {
    if (!sync) return;
    const p = engine.position() ?? 0;
    const [blockId, ...rest] = sync.queue;
    const isFirst = sync.marked === 0;
    const t = isFirst ? Math.max(0, p - 0.08) : snapToBeat(p - 0.08, attack, beatDur);
    if (isFirst) {
      const nextStarts = { ...(ultimo().starts || {}) };
      delete nextStarts[blockId];
      setTrackStudio({ attack: Math.round(t * 100) / 100, starts: nextStarts, introBars: null });
    } else setTrackStudio({ starts: { ...(ultimo().starts || {}), [blockId]: t } });
    if (!rest.length) {
      stopAll();
      setFlash('Struttura salvata.');
    } else setSync({ queue: rest, marked: sync.marked + 1 });
  };

  // posizione come il display di Logic: "5.3" = battuta 5, battito 3
  const barBeat = (t) => {
    if (!bpm) return formatTime(Math.max(0, t));
    const rel = t - attack;
    if (rel < -0.01) return 'Intro';
    const b = Math.floor(rel / barDur);
    const be = Math.floor((rel - b * barDur) / beatDur);
    return `${b + 1}.${be + 1}`;
  };

  function scegliPezzo(nuovo) {
    if (modeRef.current !== 'idle') return;
    setSheet(null);
    setScelto(nuovo);
    scrivi('amit.studio.pezzo', String(nuovo));
  }
  async function scegliBeat(nuovoBeat) {
    setSheet(null);
    await aggiornaPezzo(id, { beatId: nuovoBeat });
  }
  async function importa() {
    setSheet(null);
    const file = await scegliAudio();
    if (!file) return;
    mostra('Analizzo il beat…');
    try {
      const nuovo = await importaBeat(file);
      await aggiornaPezzo(id, { beatId: nuovo });
      mostra('Beat pronto.');
    } catch {
      mostra('Non riesco a leggere questo file audio.');
    }
  }

  if (pezzi && !pezzo) {
    return (
      <Pannello titolo="Studio">
        <p className="vuoto">Scrivi un testo in Testi e poi registralo qui, sul suo beat.</p>
      </Pannello>
    );
  }
  if (!pezzo || !track) return <Pannello titolo="Studio" />;

  const active = mode === 'recording' || mode === 'playing';
  const busy = mode !== 'idle';
  const micSilent = mode === 'recording' && silentSince.current && performance.now() - silentSince.current > 2500 && pre <= 0.02;
  const counting = active && pre > 0.02;
  const rawCur = active && !sync && !counting ? lineAt(pos, timeline) : -1;
  const current = selectedLine != null && rawCur >= 0 && rawCur < selectedLine ? -1 : rawCur;
  const selBlock = selectedLine != null ? timeline.blocks.find((b) => b.first === selectedLine) : null;
  const syncLabel = sync ? timeline.blocks.find((b) => b.id === sync.queue[0])?.label : null;
  const beatV2 = beat ? { ...beat, peaks: beatPeaks } : null;

  let overlay = null;
  if (counting) {
    overlay = (
      <>
        <span className="muted">{mode === 'recording' ? 'Si registra tra' : 'Parte tra'}</span>
        <span className="big-count">{Math.ceil(pre / beatDur)}</span>
      </>
    );
  } else if (active && !sync && current < 0) {
    const next = nextBlockAfter(pos, timeline);
    if (next) {
      const beatsLeft = Math.ceil((next.start - pos) / beatDur);
      overlay =
        beatsLeft <= 8 ? (
          <>
            <span className="muted">{next.label} tra</span>
            <span className="big-count">{beatsLeft}</span>
          </>
        ) : (
          <span className="muted">
            {pos < (timeline.blocks[0]?.start ?? 0) ? 'Intro del beat' : 'Pausa'}: {next.label} tra {Math.ceil((next.start - pos) / barDur)} battute
          </span>
        );
    }
  }
  if (sync) overlay = <span className="muted">Tocca il tasto grande quando inizia la sezione</span>;

  return (
    <Pannello titolo="Studio" className={`pannello-studio${mode === 'recording' ? ' is-rec' : ''}`}>
      <button className="scelta-pezzo" onClick={() => setSheet('pezzo')} disabled={busy}>
        <span className="scelta-pezzo-nome">{track.title}</span>
        <span className="scelta-pezzo-cambia">Cambia</span>
      </button>

      {!beatId || beat === null ? (
        <div className="studio-vuoto">
          <p>Questo pezzo non ha ancora un beat.</p>
          <button className="tasto-pieno largo" onClick={() => setSheet('beat')}>
            Scegli il beat
          </button>
        </div>
      ) : (
        <>
          {/* barra di controllo come Logic: trasporto + display */}
          <div className="ctrl-bar">
            <button
              className={`cb-btn${mode === 'playing' ? ' on' : ''}`}
              onClick={onPlay}
              disabled={!beatBuf || mode === 'recording' || mode === 'starting' || mode === 'saving'}
              aria-label={mode === 'playing' ? 'Stop' : 'Play'}
            >
              {mode === 'loading' ? <span className="spinner" /> : <Icona nome={mode === 'playing' ? 'stop' : 'play'} size={20} />}
            </button>
            <button
              className={`cb-btn rec${mode === 'recording' ? ' on' : ''}${counting && mode === 'recording' ? ' conto' : ''}`}
              style={{ '--battito': `${beatDur}s` }}
              onClick={() => {
                if (modeRef.current === 'recording') return onRec();
                if (view !== 'rec') {
                  autoBackRef.current = true;
                  setView('rec');
                }
                return onRec();
              }}
              disabled={!beatBuf || mode === 'playing' || mode === 'saving' || mode === 'starting' || mode === 'loading'}
              aria-label={mode === 'recording' ? 'Ferma registrazione' : `Registra su ${nomeCanale(canaleValido)}`}
            >
              {mode === 'recording' ? <Icona nome="stop" size={18} /> : <span className="cb-rec-dot" />}
            </button>
            <div className="lcd" role="group" aria-label="Display">
              <span className="lcd-cell lcd-pos">
                <b>{barBeat(active ? pos : startAt)}</b>
                <small>{formatTime(active ? pos : startAt)}</small>
              </span>
              <button className="lcd-cell" onClick={() => setSheet('settings')} disabled={active}>
                <b>{bpm || '—'}</b>
                <small>BPM</small>
              </button>
              <button className="lcd-cell" onClick={() => setSheet('beat')} disabled={busy}>
                <b>{beat?.tonalita || 'Beat'}</b>
                <small>{beat?.tonalita ? 'Tonalità' : 'Cambia'}</small>
              </button>
            </div>
          </div>
          <div className="ctrl-bar2">
            <button className={`cb-tasto${countIn ? ' on' : ''}`} onClick={() => setCountIn(!countIn)} disabled={active}>
              Click
            </button>
            <button className={`cb-tasto${headphones ? ' on' : ''}`} onClick={() => setHeadphones(!headphones)} disabled={active}>
              {headphones ? 'Cuffie' : 'Altoparlante'}
            </button>
            <button className={`cb-tasto${view === 'rec' ? ' on' : ''}`} onClick={() => setView(view === 'rec' ? 'mix' : 'rec')} disabled={active}>
              Testo
            </button>
            <button className="cb-tasto" onClick={() => setSheet('structure')} disabled={active}>
              Struttura
            </button>
            <button className="cb-tasto" onClick={() => setSheet('settings')} disabled={active}>
              Regola
            </button>
          </div>

          {mode === 'recording' && (
            <div className={`meter${micSilent ? ' silent' : ''}`}>
              <span className="fx-label">Mic</span>
              <div className="meter-bar">
                <div style={{ width: `${Math.min(100, Math.sqrt(level) * 140)}%` }} />
                <i className="meter-tacca" />
              </div>
              <span className={`spia-clip${clip ? ' accesa' : ''}`}>Clip</span>
              {micSilent && <span className="small error">Non sento niente</span>}
            </div>
          )}

          {error && (
            <button className="notice error-box" onClick={() => setError('')}>
              {error}
            </button>
          )}
          {flash && <div className="studio-flash">{flash}</div>}
          {beatError && <p className="error small">{beatError}</p>}
          {clip && mode === 'idle' && <p className="studio-avviso">L'ultima take ha distorto (spia Clip): allontanati un po' dal microfono.</p>}

          <StudioNotes key={track.id} track={track} compact={view === 'rec'} />

          {pezzo.provino && view === 'mix' && (
            <button className="riga-provino" onClick={() => setSheet('provino')}>
              <Icona nome="play" size={16} />
              <span>Provino salvato</span>
              <span className="muted">{formatTime(pezzo.provino.durata)}</span>
            </button>
          )}

          {view === 'mix' && (
            <MixEditor
              takes={takes}
              beat={beatV2}
              beatBuf={beatBuf}
              duration={duration}
              blocks={timeline.blocks}
              position={mode === 'playing' ? pos : startAt}
              playing={mode === 'playing'}
              loading={mode === 'loading'}
              lat={lat}
              engine={engine}
              loadTakeBuffer={loadTakeBuffer}
              loadVoices={loadVoices}
              onSeek={onSeek}
              onPlay={onPlay}
              onEdited={onEdited}
              mixCh={mixRef.current.mute ? mixRef.current : mixCh}
              onToggleCh={toggleCh}
              onOpenFx={() => setSheet('fx')}
              onAudition={(t) =>
                setTimeout(() => {
                  const tt = takesRef.current.find((x) => x.id === t.id) || t;
                  const from = Math.max(0, tt.offset - takeLatency(tt, lat) + (tt.trimStart || 0) - 1);
                  playFromRef.current?.(from, { only: [tt.id] });
                }, 200)
              }
              onOpenMix={() => setSheet('mix')}
              track={track}
              barDur={barDur}
              attack={attack}
              recRole={canaleValido}
              setRecRole={setRecRole}
              canali={canali}
              onAggiungiCanale={aggiungiCanale}
              onRinomina={rinominaCanale}
              onEliminaCanale={eliminaCanale}
              onAvviso={setFlash}
              selCh={selCh}
              setSelCh={setSelCh}
              channels={channels}
              setChannel={setChannel}
              fxCount={fxCount}
              beatMap={null}
              onOpenChannelFx={(role) => {
                setSelCh(role);
                setSheet('chfx');
              }}
            />
          )}

          {view === 'rec' && (
            <>
              {!active && !sync && <div className="btl-label">Da dove registri? Tocca il beat o una riga del testo.</div>}
              <BeatTimeline
                peaks={beatPeaks}
                duration={duration}
                position={active ? pos : startAt}
                startAt={startAt}
                blocks={timeline.blocks}
                onSeek={onSeek}
                disabled={mode === 'recording' || mode === 'starting' || mode === 'saving'}
                recording={mode === 'recording'}
              />

              <Teleprompter
                timeline={timeline}
                current={current}
                following={active}
                selectedLine={selectedLine}
                fontSize={fontSize}
                onPickLine={onPickLine}
                onPickSection={(b) => onMarkSection(b.id) || onPickLine(b.first)}
                overlay={overlay}
              />

              {!active && !sync && beatBuf && (
                <div className="startbar">
                  <div className="grow min0">
                    <div className="fx-label">Partenza</div>
                    <div className="small ellipsis">
                      <b className="mono">{formatTime(startAt)}</b>
                      <span className="muted">
                        {' '}
                        {startPick == null
                          ? firstBlock
                            ? `${preRoll} s prima di ${firstBlock.label}`
                            : 'inizio del beat'
                          : selectedLine != null
                            ? `${preRoll} s prima ${selBlock ? `di ${selBlock.label}` : 'della riga scelta'}`
                            : 'scelta da te'}
                      </span>
                    </div>
                  </div>
                  <button
                    className="btn sm"
                    onClick={() => {
                      setSelectedLine(null);
                      setStartPick(0);
                      setPos(0);
                    }}
                  >
                    Inizio
                  </button>
                  <button className="btn sm" onClick={() => nudgeStart(-5)}>
                    −5 s
                  </button>
                  <button className="btn sm" onClick={() => nudgeStart(5)}>
                    +5 s
                  </button>
                </div>
              )}

              {!active && !sync && mode !== 'loading' && (
                <div className="scelta-traccia" role="radiogroup" aria-label="Su che traccia registri">
                  {canali.map((c) => (
                    <button key={c.id} role="radio" aria-checked={canaleValido === c.id} className={canaleValido === c.id ? 'on' : ''} onClick={() => setRecRole(c.id)}>
                      {c.nome}
                    </button>
                  ))}
                  <button className="aggiungi" onClick={aggiungiCanale} aria-label="Nuova traccia">
                    +
                  </button>
                </div>
              )}

              {sync ? (
                <div className="transport sync">
                  <button className="btn ghost" onClick={stopAll}>
                    Annulla
                  </button>
                  <button className="btn primary big sync-btn" onClick={markSync}>
                    {syncLabel} parte ora
                  </button>
                </div>
              ) : (
                <div className="transport">
                  <button className="t-btn" onClick={() => setView('mix')} disabled={active}>
                    <span className="t-count">{takes.length}</span>
                    <span>Tracce</span>
                  </button>
                  <button className="t-btn" onClick={onPlay} disabled={!beatBuf || mode === 'recording' || mode === 'starting' || mode === 'saving' || mode === 'loading'}>
                    {mode === 'loading' ? <span className="spinner" /> : <Icona nome={mode === 'playing' ? 'stop' : 'play'} size={24} />}
                    <span>{mode === 'loading' ? 'Preparo…' : mode === 'playing' ? 'Stop' : 'Ascolta'}</span>
                  </button>
                  <button
                    className={`rec-main${mode === 'recording' ? ' on' : ''}${counting && mode === 'recording' ? ' conto' : ''}`}
                    style={{ '--battito': `${beatDur}s` }}
                    onClick={onRec}
                    disabled={!beatBuf || mode === 'playing' || mode === 'saving' || mode === 'starting' || mode === 'loading'}
                    aria-label={mode === 'recording' ? 'Ferma registrazione' : 'Registra'}
                  >
                    {mode === 'recording' ? <Icona nome="stop" size={28} /> : mode === 'saving' || mode === 'starting' ? <span className="spinner big" /> : 'Rec'}
                  </button>
                  <button className="t-btn" onClick={() => setSheet('mix')} disabled={active}>
                    <Icona nome="beat" size={22} />
                    <span>Mix</span>
                  </button>
                  <button className="t-btn" onClick={() => setSheet('settings')} disabled={active}>
                    <Icona nome="altro" size={22} />
                    <span>Regola</span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <Foglio aperto={sheet === 'pezzo'} onChiudi={() => setSheet(null)} titolo="Su che pezzo lavori">
        <div className="foglio-scorre">
          {pezzi
            ?.filter((p) => !p.finito || p.id === pezzo.id)
            .map((p) => (
              <button key={p.id} className={`foglio-voce${p.id === pezzo.id ? ' scelto' : ''}`} onClick={() => scegliPezzo(p.id)}>
                {titoloDi(p)}
              </button>
            ))}
        </div>
      </Foglio>
      <Foglio aperto={sheet === 'beat'} onChiudi={() => setSheet(null)} titolo="Su che beat registri">
        <SceltaBeat attuale={beatId} onScegli={scegliBeat} onImporta={importa} />
      </Foglio>
      {sheet === 'provino' && pezzo.provino && <FoglioProvino provino={pezzo.provino} titolo={track.title} onChiudi={() => setSheet(null)} />}

      {sheet === 'fx' && <EffectsSheet fx={fx} onChange={changeFx} onPlay={onPlay} playing={mode === 'playing'} loading={mode === 'loading'} onClose={() => setSheet(null)} />}
      {sheet === 'chfx' && (
        <EffectsSheet
          title={`Plug-in: ${nomeCanale(selCh)}`}
          fx={chFx(selCh)}
          onChange={(strip) => setChannel(selCh, { fx: strip })}
          onPlay={onPlay}
          playing={mode === 'playing'}
          loading={mode === 'loading'}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'mix' && (
        <MixSheet
          takes={takes}
          track={track}
          engine={engine}
          beatBuf={beatBuf}
          loadVoices={loadVoices}
          fx={fx}
          bpm={bpm}
          voiceDb={voiceDb}
          setVoiceDb={setVoiceDb}
          beatVol={beatVol}
          setBeatVol={setBeatVol}
          nudgeLat={nudgeLat}
          curLatMs={curLatMs}
          headphones={headphones}
          onEdited={onEdited}
          onPlay={onPlay}
          playing={mode === 'playing'}
          loading={mode === 'loading'}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'structure' && (
        <StructureSheet
          timeline={timeline}
          attack={attack}
          attackAuto={attackAuto}
          autoAttack={autoAttack}
          barDur={barDur}
          barsPerLine={barsPerLine}
          starts={starts}
          onChange={(c) => setTrackStudio({ ...c, introBars: null })}
          onListen={(t) => {
            setSheet(null);
            setStartPick(t);
            playFrom(t, { beatOnly: true });
          }}
          onSync={startSync}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'settings' && (
        <StudioSettings
          onClose={() => setSheet(null)}
          countIn={countIn}
          setCountIn={setCountIn}
          preRoll={preRoll}
          setPreRoll={setPreRoll}
          monitor={monitor}
          setMonitor={setMonitor}
          headphones={headphones}
          setHeadphones={setHeadphones}
          latSpk={Math.round(takeLatency({ mode: 'speaker' }, lat) * 1000)}
          latHp={Math.round(takeLatency({ mode: 'headphones' }, lat) * 1000)}
          setLatSpk={setLatSpk}
          setLatHp={setLatHp}
          onCalibrate={() => {
            setSheet(null);
            onCalibrate();
          }}
          beatVol={beatVol}
          setBeatVol={setBeatVol}
          fontSize={fontSize}
          setFontSize={setFontSize}
          bpm={bpm}
          setBpm={(v) => updateTrack(id, { bpm: v })}
        />
      )}
    </Pannello>
  );
}

// Il provino salvato nel pezzo: lo ascolti col lettore dell'iPhone e lo salvi su File (o lo mandi).
function FoglioProvino({ provino, titolo, onChiudi }) {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  useEffect(() => {
    let u = '';
    let vivo = true;
    leggiAudio(provino.audioId).then((a) => {
      if (!vivo || !a) return;
      u = URL.createObjectURL(a.blob);
      setUrl(u);
      const nome = (titolo || 'Provino').replace(/[^\p{L}\p{N} ()._-]+/gu, '').trim() || 'Provino';
      setFile(new File([a.blob], `${nome} - provino.wav`, { type: 'audio/wav' }));
    });
    return () => {
      vivo = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [provino.audioId, titolo]);
  const condividi = async () => {
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch {
      /* annullato */
    }
  };
  return (
    <Foglio aperto onChiudi={onChiudi} titolo="Provino">
      {url && <audio className="lettore" src={url} controls playsInline />}
      {file && typeof navigator.share === 'function' && (
        <button className="foglio-voce" onClick={condividi}>
          Salva su File o manda
        </button>
      )}
    </Foglio>
  );
}
