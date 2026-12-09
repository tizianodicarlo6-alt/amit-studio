// Stanza Studio (a destra): registri sul beat del pezzo, col testo che scorre.
// Tracce a un tocco (Voce, Doppia, Adlib), mix semplice e provino salvato come file sul telefono.
// Il motore audio è quello della V2 (src/studio/engine.js): beat e voce sullo stesso orologio.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, conDb, aggiornaPezzo, nuovaTake, aggiornaTake, eliminaTake, leggiAudio } from '../db/db.js';
import { importaBeat, scegliAudio } from '../db/beatDb.js';
import { titolo as titoloDi } from '../lib/testo.js';
import { righeDaCantare, rigaAlTempo, durataBattuta, nomeProvino, segmentiAccesi, posizioneTacca, contatore, numeroTake } from '../lib/studio.js';
import { computePeaks } from '../lib/audio.js';
import Meta from '../components/Meta.jsx';
import { salvaFile } from '../lib/file.js';
import { StudioEngine, takeToWav } from '../studio/engine.js';
import { buildVoices, takeLabels } from '../studio/voices.js';
import { FX_ORDER, FX_PRESETS } from '../studio/fx.js';
import { micErrorMessage } from '../components/useRecorder.js';
import Pannello from '../components/Pannello.jsx';
import Foglio from '../components/Foglio.jsx';
import SceltaBeat from '../components/SceltaBeat.jsx';
import Icona from '../components/Icona.jsx';

const RUOLI = [
  ['main', 'Voce'],
  ['double', 'Doppia'],
  ['adlib', 'Adlib'],
];
const SEGMENTI = 24;
const MIX_BASE = { voce: 1, beat: 0.8, fx: 'provino' };
const tempo = (s) => {
  const x = Math.max(0, s || 0);
  return `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
};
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
  const motore = useRef(null);
  if (!motore.current) motore.current = new StudioEngine();
  const engine = motore.current;

  const [scelto, setScelto] = useState(() => Number(leggi('amit.studio.pezzo')) || null);
  const [stato, setStatoVero] = useState('fermo'); // fermo | carico | registro | salvo | ascolto
  const statoRef = useRef('fermo');
  const setStato = (s) => {
    statoRef.current = s;
    setStatoVero(s);
  };
  const [pos, setPos] = useState(0);
  const [conto, setConto] = useState(0);
  const [ruolo, setRuolo] = useState('main');
  const [cuffie, setCuffie] = useState(() => leggi('amit.studio.cuffie') !== '0');
  const [daRiga, setDaRiga] = useState(0);
  const [errore, setErrore] = useState('');
  const [foglio, setFoglio] = useState(null); // 'pezzo' | 'beat' | 'mix' | una take
  const [provino, setProvino] = useState(null); // WAV pronto da salvare
  const [buf, setBuf] = useState(null); // il beat pronto da suonare

  const giro = useRef(0);
  const registrazione = useRef(null);
  const striscia = useRef(null);
  const traccia = useRef([]); // livelli della take in corso: [secondo del beat, picco]
  const [picco, setPicco] = useState(0);
  const [clip, setClip] = useState(false);
  const [onde, setOnde] = useState(() => new Map()); // audioId → forma d'onda (picchi 0–1)
  const telePrompter = useRef(null);
  const ruoloRef = useRef(ruolo);
  const cuffieRef = useRef(cuffie);
  const pezzoIdRef = useRef(null);
  const attivaRef = useRef(attiva);
  attivaRef.current = attiva;
  const generazione = useRef(0); // per ignorare un provino preparato con un mix vecchio

  const pezzi = useLiveQuery(() => db.pezzi.orderBy('modificata').reverse().toArray(), []);
  const pezzo = useMemo(() => {
    if (!pezzi?.length) return null;
    return pezzi.find((p) => p.id === scelto) || pezzi.find((p) => p.beatId) || pezzi[0];
  }, [pezzi, scelto]);
  pezzoIdRef.current = pezzo?.id ?? null;
  // Il pezzo scelto si ricorda: lo Studio non cambia pezzo da solo se modifichi un altro testo.
  useEffect(() => {
    if (pezzo && pezzo.id !== scelto) {
      setScelto(pezzo.id);
      scrivi('amit.studio.pezzo', String(pezzo.id));
    }
  }, [pezzo, scelto]);
  const beat = useLiveQuery(() => (pezzo?.beatId ? db.beat.get(pezzo.beatId) : null), [pezzo?.beatId]);
  const take = useLiveQuery(() => (pezzo ? db.take.where('pezzoId').equals(pezzo.id).sortBy('creata') : []), [pezzo?.id]);

  const mix = { ...MIX_BASE, ...(pezzo?.mix || {}) };
  const studio = pezzo?.studio || {};
  const attacco = studio.attacco || 0;
  const bpm = beat?.bpm || 0;
  const battuta = durataBattuta(bpm);
  const righe = useMemo(() => righeDaCantare(pezzo?.testo || ''), [pezzo?.testo]);
  const inMoto = stato === 'registro' || stato === 'ascolto';
  const rigaAccesa = inMoto ? rigaAlTempo(pos, { bpm, attacco, righe: righe.length }) : daRiga;
  const nomi = useMemo(() => takeLabels((take || []).map((t) => ({ id: t.id, audioId: t.audioId, role: t.ruolo, createdAt: t.creata }))), [take]);
  const occupato = stato !== 'fermo';

  // Il beat del pezzo si prepara subito, così REC e Ascolta partono dentro il tocco.
  useEffect(() => {
    let vivo = true;
    setBuf(null);
    if (!beat?.audioId) return undefined;
    leggiAudio(beat.audioId)
      .then((a) => (a ? engine.loadBuffer(beat.audioId, a.blob) : null))
      .then((b) => {
        if (vivo) setBuf(b);
      })
      .catch(() => {
        if (vivo) setErrore('Non riesco a leggere il beat di questo pezzo.');
      });
    return () => {
      vivo = false;
    };
  }, [beat?.audioId, engine]);

  useEffect(() => {
    setDaRiga(0);
    generazione.current++; setProvino(null);
    setPos(0);
  }, [pezzo?.id]);

  // La riga accesa resta in vista.
  useEffect(() => {
    const el = telePrompter.current?.querySelector('.tp-riga.accesa');
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [rigaAccesa]);

  // Le forme d'onda per la striscia: il beat in grigio, le take sopra.
  useEffect(() => {
    let vivo = true;
    const da = [];
    if (buf && beat && !onde.has(beat.audioId)) da.push([beat.audioId, Promise.resolve(buf), 320]);
    for (const t of take || []) if (!onde.has(t.audioId)) da.push([t.audioId, caricaTake(t), 160]);
    if (!da.length) return undefined;
    Promise.all(da.map(([id, p, n]) => p.then((b) => [id, computePeaks(b.getChannelData(0), n)]).catch(() => null))).then((r) => {
      if (!vivo) return;
      setOnde((prima) => {
        const m = new Map(prima);
        for (const x of r) if (x) m.set(x[0], x[1]);
        return m;
      });
    });
    return () => {
      vivo = false;
    };
  }, [buf, beat, take]); // eslint-disable-line react-hooks/exhaustive-deps

  async function caricaTake(t) {
    if (engine.buffers.has(t.audioId)) return engine.buffers.get(t.audioId);
    const a = await leggiAudio(t.audioId);
    if (!a?.blob) throw new Error('registrazione non trovata');
    return engine.loadBuffer(t.audioId, a.blob);
  }

  async function voci() {
    const scelte = (take || []).filter((t) => t.inclusa !== 0);
    const conBuf = await Promise.all(
      scelte.map(async (t) => ({
        id: t.id,
        audioId: t.audioId,
        offset: t.offset,
        duration: t.durata,
        role: t.ruolo,
        mode: t.modo,
        buffer: await caricaTake(t),
      })),
    );
    return buildVoices(conBuf, { voiceGain: mix.voce });
  }

  const ferma = useCallback(async () => {
    if (statoRef.current === 'salvo') return; // sta già salvando: non interrompere
    cancelAnimationFrame(giro.current);
    setConto(0);
    if (statoRef.current === 'registro' && registrazione.current) {
      setStato('salvo');
      const h = registrazione.current;
      registrazione.current = null;
      try {
        const r = await h.stop();
        if (r.silent) {
          setErrore('La registrazione è muta: controlla il permesso del microfono (Impostazioni, Safari, Microfono) e riprova.');
        } else if (r.duration >= 0.5) {
          const salvata = await nuovaTake({
            pezzoId: pezzoIdRef.current,
            blob: takeToWav(r.samples, r.sr),
            offset: r.offset,
            durata: r.duration,
            sr: r.sr,
            ruolo: ruoloRef.current,
            modo: cuffieRef.current ? 'headphones' : 'speaker',
          });
          try {
            const ab = new AudioBuffer({ length: r.samples.length, sampleRate: r.sr, numberOfChannels: 1 });
            ab.copyToChannel(r.samples, 0);
            engine.buffers.set(salvata.audioId, ab);
          } catch {
            /* si ricarica dal database quando serve */
          }
          generazione.current++; setProvino(null);
          mostra('Take salvata. Tocca Ascolta.');
        }
      } catch (e) {
        setErrore(`Non sono riuscito a salvare la registrazione (${e?.message || e}).`);
      }
      await engine.endMicSession(); // il riascolto torna sull'altoparlante a volume pieno
      setStato('fermo');
      return;
    }
    engine.stop();
    setStato('fermo');
  }, [engine, mostra]);

  // Se lasci lo Studio (scorri via o chiudi l'app) si ferma tutto; una take in corso si salva.
  useEffect(() => {
    if (!attiva && statoRef.current !== 'fermo') ferma();
  }, [attiva, ferma]);
  useEffect(() => {
    const via = () => {
      if (document.visibilityState === 'hidden' && statoRef.current !== 'fermo') ferma();
    };
    document.addEventListener('visibilitychange', via);
    return () => {
      document.removeEventListener('visibilitychange', via);
    };
  }, [ferma]);
  useEffect(() => {
    return () => {
      cancelAnimationFrame(giro.current);
      if (statoRef.current === 'registro') ferma().finally(() => engine.dispose()); // si salva anche se la stanza si chiude
      else engine.dispose();
    };
  }, [engine, ferma]);

  const avanza = useCallback(() => {
    const p = engine.position();
    if (p == null) return;
    setPos(p);
    setConto(engine.countInLeft());
    if (statoRef.current === 'registro') {
      const l = engine.micLevel();
      setPicco((prima) => Math.max(l, prima * 0.88)); // scende piano, così si legge
      if (l >= 0.98) setClip(true); // la spia resta accesa fino alla fine della take
      if (p >= 0) traccia.current.push([p, l]);
    }
    const fine = engine.playing?.length ?? 0;
    if (p > fine + 0.3) {
      ferma();
      return;
    }
    giro.current = requestAnimationFrame(avanza);
  }, [engine, ferma]);

  const partenza = () => (daRiga > 0 ? Math.max(0, attacco + (daRiga - 1) * battuta) : 0);

  async function rec() {
    if (statoRef.current === 'registro') return ferma();
    if (statoRef.current !== 'fermo' || !buf) return;
    engine.unlock(); // dentro il tocco: su iPhone è obbligatorio
    setErrore('');
    setStato('carico');
    ruoloRef.current = ruolo;
    cuffieRef.current = cuffie;
    try {
      // Per doppie e adlib senti le voci già registrate
      const guida = ruolo === 'main' ? [] : await voci();
      if (statoRef.current !== 'carico' || !attivaRef.current) return; // nel frattempo sei uscito
      const h = await engine.record({
        beat: buf,
        from: partenza(),
        beatGain: mix.beat,
        countIn: bpm ? 4 : 0,
        bpm,
        monitor: false,
        fx: mix.fx,
        speaker: !cuffie,
        guide: guida,
      });
      if (statoRef.current !== 'carico' || !attivaRef.current) {
        await h.stop().catch(() => {});
        await engine.endMicSession();
        if (statoRef.current === 'carico') setStato('fermo');
        return;
      }
      registrazione.current = h;
      traccia.current = [];
      setPicco(0);
      setClip(false);
      setStato('registro');
      giro.current = requestAnimationFrame(avanza);
    } catch (e) {
      setErrore(micErrorMessage(e));
      await engine.endMicSession();
      setStato('fermo');
    }
  }

  async function ascolta() {
    if (statoRef.current === 'ascolto') return ferma();
    if (statoRef.current !== 'fermo' || !buf || !beat) return;
    engine.stop();
    engine.primePlayer(); // dentro il tocco: sblocca il lettore dell'iPhone
    setErrore('');
    setStato('carico');
    try {
      const v = await voci();
      const da = partenza();
      if (v.length) await engine.playMixMedia({ beat: buf, voices: v, from: da, beatGain: mix.beat, bpm, fx: mix.fx });
      else await engine.playBeatMedia(beat.audioId, da, buf.duration);
      if (statoRef.current !== 'carico' || !attivaRef.current) {
        engine.stop();
        if (statoRef.current === 'carico') setStato('fermo');
        return;
      }
      setStato('ascolto');
      giro.current = requestAnimationFrame(avanza);
    } catch (e) {
      setErrore(`Non riesco a riprodurre (${e?.message || e}). Tocca di nuovo Ascolta.`);
      engine.stop();
      setStato('fermo');
    }
  }

  function scegliPezzo(id) {
    setFoglio(null);
    setScelto(id);
    scrivi('amit.studio.pezzo', String(id));
  }

  async function scegliBeat(beatId) {
    setFoglio(null);
    await aggiornaPezzo(pezzo.id, { beatId });
  }

  async function importa() {
    setFoglio(null);
    const file = await scegliAudio();
    if (!file) return;
    mostra('Analizzo il beat…');
    try {
      const id = await importaBeat(file);
      await aggiornaPezzo(pezzo.id, { beatId: id });
      mostra('Beat pronto.');
    } catch {
      mostra('Non riesco a leggere questo file audio.');
    }
  }

  function cambiaMix(cambi) {
    generazione.current++;
    setProvino(null);
    conDb(() => db.pezzi.update(pezzo.id, { mix: { ...mix, ...cambi } }));
  }

  function segnaAttacco() {
    const a = Math.max(0, pos);
    conDb(() => db.pezzi.update(pezzo.id, { studio: { ...studio, attacco: a } }));
    mostra(`Il testo parte a ${tempo(a)}: una barra per battuta.`);
  }

  // Due passi (regola dell'iPhone): prima preparo il provino, poi lo condividi con un tocco.
  async function preparaProvino() {
    if (!buf) return;
    const g = ++generazione.current;
    setProvino('preparo');
    try {
      const v = await voci();
      const wav = await engine.renderMix({ beat: buf, voices: v, beatGain: mix.beat, fx: mix.fx, bpm });
      if (g === generazione.current) setProvino(wav);
    } catch (e) {
      if (g !== generazione.current) return;
      setProvino(null);
      mostra(`Non riesco a preparare il provino (${e?.message || e}).`);
    }
  }

  async function salvaProvino() {
    const esito = await salvaFile(nomeProvino(pezzo.titolo), provino, 'audio/wav');
    if (esito === 'scaricato') mostra('Provino scaricato.');
  }

  function cambiaCuffie() {
    scrivi('amit.studio.cuffie', cuffie ? '0' : '1');
    setCuffie(!cuffie);
  }

  // La striscia del beat: forma d'onda del beat in grigio, le take sopra in bianco, la testina.
  useEffect(() => {
    const c = striscia.current;
    if (!c) return;
    const d = buf?.duration || 0;
    const w = (c.width = c.clientWidth * 2);
    const h = (c.height = c.clientHeight * 2);
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    if (!d) return;
    const x = (sec) => (Math.max(0, sec) / d) * w;
    const barre = (picchi, da, a, colore, alto) => {
      if (!picchi?.length) return;
      g.fillStyle = colore;
      const larg = (a - da) / picchi.length;
      picchi.forEach((p, i) => {
        const bh = Math.max(2, p * alto);
        g.fillRect(da + i * larg, (h - bh) / 2, Math.max(1, larg - 1), bh);
      });
    };
    barre(onde.get(beat?.audioId), 0, w, '#2e2e2e', h * 0.9);
    for (const t of take || []) {
      if (t.inclusa === 0) continue;
      const da = x(t.offset);
      const a = x(t.offset + t.durata);
      const p = onde.get(t.audioId);
      if (p) barre(p, da, a, 'rgba(255,255,255,0.55)', h * 0.7);
      else {
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.fillRect(da, h * 0.3, a - da, h * 0.4);
      }
    }
    if (stato === 'registro' && traccia.current.length) {
      g.fillStyle = '#ff2d2d';
      for (const [sec, l] of traccia.current) {
        const bh = Math.max(2, Math.min(1, l * 2.5) * h * 0.8);
        g.fillRect(x(sec), (h - bh) / 2, 2, bh);
      }
    }
    g.fillStyle = '#ffffff';
    g.fillRect(x(pos) - 1, 0, 2, h);
  });

  if (pezzi && !pezzo) {
    return (
      <Pannello titolo="Studio">
        <p className="vuoto">Scrivi un testo in Testi: qui lo registri sul suo beat.</p>
      </Pannello>
    );
  }

  const durata = buf?.duration || beat?.durata || 0;
  const takeAperta = foglio && typeof foglio === 'object' ? foglio : null;
  const battitoSec = 60 / (bpm || 100);
  const battitiMancanti = conto > 0 ? Math.ceil(conto / battitoSec) : 0;
  const numeri = numeroTake(take || []);
  const prossima = String((take?.length || 0) + 1).padStart(2, '0');
  const nomeRuolo = (k) => RUOLI.find(([r]) => r === k)?.[1] || 'Voce';
  const accese = segmentiAccesi(picco, SEGMENTI);
  const tacca = posizioneTacca(-12, SEGMENTI);

  return (
    <Pannello titolo="Studio">
      <button className="scelta-pezzo" onClick={() => setFoglio('pezzo')} disabled={occupato}>
        <span className="scelta-pezzo-nome">{pezzo ? titoloDi(pezzo) : ''}</span>
        <span className="scelta-pezzo-cambia">Cambia</span>
      </button>

      {pezzo && !pezzo.beatId && (
        <div className="studio-vuoto">
          <p>Questo pezzo non ha ancora un beat.</p>
          <button className="tasto-pieno largo" onClick={() => setFoglio('beat')}>
            Scegli il beat
          </button>
        </div>
      )}

      {pezzo?.beatId && (
        <>
          <button className="beat-nome" onClick={() => setFoglio('beat')} disabled={occupato}>
            <Meta parti={[beat?.titolo || 'Beat', bpm && `${bpm} bpm`, beat?.tonalita]} />
          </button>

          {/* Il display: come quello di un registratore da studio */}
          <section className={`display${stato === 'registro' ? ' in-rec' : ''}`} aria-label="Registratore">
            <div className="display-alto">
              <span className="contatore" aria-live="off">
                {battitiMancanti ? `- ${battitiMancanti} -` : contatore(pos)}
              </span>
              <span className="display-take">
                <span>Take {stato === 'registro' || stato === 'salvo' ? prossima : take?.length ? numeri.get(take[take.length - 1].id) : '01'}</span>
                <span className="display-ruolo">{nomeRuolo(ruolo)}</span>
              </span>
            </div>
            <div className="livello" aria-hidden="true">
              {Array.from({ length: SEGMENTI }, (_, i) => (
                <i key={i} className={`${i < accese ? 'acceso' : ''}${i === tacca ? ' tacca' : ''}`} />
              ))}
              <span className={`spia-clip${clip ? ' accesa' : ''}`}>Clip</span>
            </div>
            <canvas ref={striscia} className="striscia-beat" aria-hidden="true" />
          </section>

          <div className="teleprompter" ref={telePrompter}>
            {righe.length === 0 && <p className="tp-vuoto">Il testo di questo pezzo è vuoto: scrivilo in Testi e lo vedi scorrere qui.</p>}
            {righe.map((r, i) => (
              <button
                key={i}
                className={`tp-riga${i === rigaAccesa ? ' accesa' : ''}${inMoto && i < rigaAccesa ? ' passata' : ''}`}
                onClick={() => !occupato && setDaRiga(i)}
              >
                {r.sezione && (i === 0 || righe[i - 1].sezione !== r.sezione) && <span className="tp-sezione">{r.sezione}</span>}
                {r.testo}
              </button>
            ))}
          </div>
          <div className="tp-nota">
            <span>{daRiga > 0 ? `Parti dalla riga ${daRiga + 1}, con una battuta prima.` : 'Tocca una riga per partire da lì.'}</span>
            {stato === 'ascolto' && (
              <button className="tasto-link" onClick={segnaAttacco}>
                Il testo parte qui
              </button>
            )}
            {daRiga > 0 && stato === 'fermo' && (
              <button className="tasto-link" onClick={() => setDaRiga(0)}>
                Dall'inizio
              </button>
            )}
          </div>

          <div className="selettore" role="radiogroup" aria-label="Cosa registri">
            {RUOLI.map(([k, n]) => (
              <button key={k} role="radio" aria-checked={ruolo === k} className={ruolo === k ? 'on' : ''} onClick={() => !occupato && setRuolo(k)}>
                {n}
              </button>
            ))}
          </div>

          <div className="comandi">
            <button className={`comando${stato === 'ascolto' ? ' on' : ''}`} onClick={ascolta} disabled={!buf || stato === 'registro' || stato === 'salvo'}>
              {stato === 'ascolto' ? 'Ferma' : 'Ascolta'}
            </button>
            <button
              className={`tasto-rec${stato === 'registro' ? (battitiMancanti ? ' conto' : ' acceso') : ''}`}
              style={{ '--battito': `${battitoSec}s` }}
              onClick={rec}
              disabled={!buf || stato === 'ascolto' || stato === 'salvo' || stato === 'carico'}
              aria-label={stato === 'registro' ? 'Ferma e salva' : 'Registra'}
            >
              Rec
            </button>
            <button className={`comando${cuffie ? ' on' : ''}`} onClick={cambiaCuffie} disabled={occupato} aria-pressed={cuffie}>
              {cuffie ? 'Cuffie' : 'Altoparlante'}
            </button>
          </div>
          <p className="stato-rec">
            {!buf
              ? 'Preparo il beat…'
              : stato === 'registro'
                ? battitiMancanti
                  ? 'Il beat parte, entra dopo quattro battiti.'
                  : 'Registra. Tocca Rec per fermare e salvare.'
                : stato === 'salvo'
                  ? 'Salvo la take…'
                  : stato === 'carico'
                    ? 'Un attimo…'
                    : clip
                      ? 'L’ultima take è distorta: allontanati un po’ dal microfono.'
                      : ''}
          </p>
          {errore && <p className="foglio-nota errore">{errore}</p>}
          {!cuffie && stato === 'fermo' && <p className="foglio-nota">Senza cuffie il beat entra nel microfono: per un provino pulito usa le cuffie.</p>}

          {take?.length > 0 && (
            <>
              <div className="titoletto-riga">
                <span className="etichetta">Take</span>
                <button className="tasto-link" onClick={() => setFoglio('mix')} disabled={occupato}>
                  Mix e provino
                </button>
              </div>
              <ul className="lista">
                {take.map((t) => (
                  <li key={t.id} className="riga-take">
                    <button
                      className={`spunta${t.inclusa !== 0 ? ' on' : ''}`}
                      aria-pressed={t.inclusa !== 0}
                      aria-label="Nel mix"
                      disabled={occupato}
                      onClick={() => {
                        generazione.current++;
                        setProvino(null);
                        aggiornaTake(t.id, { inclusa: t.inclusa === 0 ? 1 : 0 });
                      }}
                    >
                      <Icona nome="spunta" size={14} spessore={3} />
                    </button>
                    <span className="take-numero">{numeri.get(t.id)}</span>
                    <div className="riga-beat-info">
                      <div className="voce-titolo">{nomeRuolo(t.ruolo)}</div>
                      <Meta className="voce-info" parti={[`da ${tempo(t.offset)}`, tempo(t.durata), t.modo === 'speaker' ? 'altoparlante' : 'cuffie']} />
                    </div>
                    <button className="tasto-icona" aria-label="Altro" disabled={occupato} onClick={() => setFoglio(t)}>
                      <Icona nome="altro" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <Foglio aperto={foglio === 'pezzo'} onChiudi={() => setFoglio(null)} titolo="Su che pezzo lavori">
        {pezzi
          ?.filter((p) => !p.finito || p.id === pezzo?.id)
          .map((p) => (
            <button key={p.id} className={`foglio-voce${p.id === pezzo?.id ? ' scelto' : ''}`} onClick={() => scegliPezzo(p.id)}>
              {titoloDi(p)}
            </button>
          ))}
      </Foglio>

      <Foglio aperto={foglio === 'beat'} onChiudi={() => setFoglio(null)} titolo="Su che beat registri">
        <SceltaBeat attuale={pezzo?.beatId} onScegli={scegliBeat} onImporta={importa} />
      </Foglio>

      <Foglio aperto={foglio === 'mix'} onChiudi={() => setFoglio(null)} titolo="Mix e provino">
        <div className="mix">
          <label className="cursore">
            <span>Voce</span>
            <input type="range" min="0" max="2" step="0.05" value={mix.voce} onChange={(e) => cambiaMix({ voce: Number(e.target.value) })} />
          </label>
          <label className="cursore">
            <span>Beat</span>
            <input type="range" min="0" max="1.5" step="0.05" value={mix.beat} onChange={(e) => cambiaMix({ beat: Number(e.target.value) })} />
          </label>
          <div className="etichetta">Effetto sulla voce</div>
          <div className="effetti">
            {FX_ORDER.map((k) => (
              <button key={k} className={`pillola${mix.fx === k ? ' on' : ''}`} onClick={() => cambiaMix({ fx: k })}>
                {FX_PRESETS[k].label}
              </button>
            ))}
          </div>
          <p className="foglio-nota">{FX_PRESETS[mix.fx]?.hint}. Le modifiche le senti al prossimo Ascolta.</p>
          {provino && provino !== 'preparo' ? (
            <button className="tasto-pieno largo" onClick={salvaProvino}>
              Salva il provino su File
            </button>
          ) : (
            <button className="tasto-bordo largo" onClick={preparaProvino} disabled={provino === 'preparo'}>
              {provino === 'preparo' ? 'Preparo il provino…' : 'Prepara il provino (WAV)'}
            </button>
          )}
          <p className="foglio-nota">Il provino resta tuo: si salva sul telefono, non va da nessuna parte.</p>
        </div>
      </Foglio>

      <Foglio aperto={!!takeAperta} onChiudi={() => setFoglio(null)} titolo={takeAperta ? nomi.get(takeAperta.id) : ''}>
        {takeAperta &&
          RUOLI.filter(([k]) => k !== takeAperta.ruolo).map(([k, n]) => (
            <button
              key={k}
              className="foglio-voce"
              onClick={() => {
                setFoglio(null);
                generazione.current++; setProvino(null);
                aggiornaTake(takeAperta.id, { ruolo: k });
              }}
            >
              Diventa {n}
            </button>
          ))}
        <button
          className="foglio-voce pericolo"
          onClick={async () => {
            const t = takeAperta;
            setFoglio(null);
            generazione.current++; setProvino(null);
            await eliminaTake(t);
            engine.buffers.delete(t.audioId);
            mostra('Take eliminata.');
          }}
        >
          Elimina la take
        </button>
      </Foglio>
    </Pannello>
  );
}
