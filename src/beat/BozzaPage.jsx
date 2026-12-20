// Bozza di beat: pad da suonare col dito, griglia da 16 passi, BPM, swing, groove pronti, annulla.
// Con REC acceso e il loop che gira, ogni colpo sui pad finisce nella griglia sul passo più vicino.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, conDb, aggiornaBozza, eliminaBozza, nuovoBeat } from '../db/db.js';
import {
  SUONI,
  PASSI,
  BPM_MIN,
  BPM_MAX,
  SWING_MAX,
  normalizzaBozza,
  cambiaPasso,
  mettiColpo,
  applicaGroove,
  GROOVE,
  ORDINE_GROOVE,
  conStoria,
  registra,
  annulla,
  vuota,
} from '../lib/bozza.js';
import { MotoreBatteria, calcolaBozza } from './motore.js';
import Armonia from './Armonia.jsx';
import { Melodia, Mix } from './Melodia.jsx';
import Struttura from './Struttura.jsx';
import { creaMidi, nomeFile } from '../lib/midi.js';
import { encodeWav } from '../lib/wav.js';
import { useTapTempo } from '../components/useTapTempo.js';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';
import './beat.css';

const musica = ({ bpm, swing, passi, tonalita, strumento, accordi, basso, suonoMelodia, melodia, mix, struttura }) => ({ bpm, swing, passi, tonalita, strumento, accordi, basso, suonoMelodia, melodia, mix, struttura });
const GIRI_BEAT = 8; // "Usa come beat": 8 giri da 4 battute = 32 battute

export default function BozzaPage() {
  const { id: idTesto } = useParams();
  const id = Number(idTesto);
  const navigate = useNavigate();
  const salvata = useLiveQuery(() => conDb(() => db.bozze.get(id)).then((b) => b || null), [id]);

  const [storia, setStoria] = useState(null); // { passato, presente: { bpm, swing, passi } }
  const [titolo, setTitolo] = useState('');
  const [suona, setSuona] = useState(false);
  const [rec, setRec] = useState(false);
  const [passoOra, setPassoOra] = useState(null);
  const [acceso, setAcceso] = useState(null); // pad appena toccato (lampo)
  const [foglio, setFoglio] = useState(null); // 'menu' | 'svuota' | 'elimina'
  const [scriviBpm, setScriviBpm] = useState(null);
  const [giroOra, setGiroOra] = useState(null); // passo nel giro di 4 battute
  const [modo, setModo] = useState('giro'); // Play suona il 'giro' (loop di 4 battute) o il 'brano' (la struttura)
  const [battutaBrano, setBattutaBrano] = useState(null); // dove siamo nel brano (per la barra)
  const [calcolo, setCalcolo] = useState(null); // null | 'in corso' | 'fatto' | 'errore'
  const [invio, setInvio] = useState(null); // null | 'in corso' | { wav, midi, nome } (file pronti) | 'errore'

  const motore = useRef(null);
  const attuale = useRef(null);
  const salva = useRef(null);
  const giro = useRef(null);
  const swingNuovo = useRef(true);

  // Prima apertura: carico la bozza una volta, poi comanda lo stato della pagina.
  useEffect(() => {
    if (salvata && !storia) {
      const b = normalizzaBozza(salvata);
      setStoria(conStoria(musica(b)));
      setTitolo(b.titolo);
    }
  }, [salvata, storia]);

  const b = storia?.presente;
  attuale.current = b;

  // Salvataggio automatico, poco dopo l'ultima modifica (non al primo caricamento).
  const primoValore = useRef(null);
  const daSalvare = useRef(false);
  const idRef = useRef(id);
  idRef.current = id;
  // Salva subito quello che manca (anche quando l'app va in sfondo o si esce dalla pagina).
  function salvaOra() {
    clearTimeout(salva.current);
    if (!daSalvare.current || !attuale.current) return;
    daSalvare.current = false;
    aggiornaBozza(idRef.current, attuale.current);
  }
  const salvaOraRef = useRef(salvaOra);
  salvaOraRef.current = salvaOra;
  useEffect(() => {
    if (!b) return undefined;
    if (!primoValore.current) {
      primoValore.current = b;
      return undefined;
    }
    daSalvare.current = true;
    clearTimeout(salva.current);
    salva.current = setTimeout(salvaOra, 400);
    return () => clearTimeout(salva.current);
  }, [b, id]);

  useEffect(() => {
    motore.current = new MotoreBatteria();
    const sfondo = () => {
      if (document.visibilityState === 'hidden') {
        salvaOraRef.current();
        motore.current?.ferma();
        setSuona(false);
        setRec(false);
      }
    };
    document.addEventListener('visibilitychange', sfondo);
    window.scrollTo(0, 0);
    return () => {
      document.removeEventListener('visibilitychange', sfondo);
      salvaOraRef.current();
      cancelAnimationFrame(giro.current);
      motore.current?.chiudi();
    };
  }, []);

  // Il passo che suona si illumina.
  useEffect(() => {
    if (!suona) {
      setPassoOra(null);
      setGiroOra(null);
      setBattutaBrano(null);
      return undefined;
    }
    const anima = () => {
      setPassoOra(motore.current.passoAttuale(attuale.current.bpm));
      setGiroOra(motore.current.passoDelGiro(attuale.current.bpm));
      setBattutaBrano(motore.current.battutaDelBrano(attuale.current.bpm));
      giro.current = requestAnimationFrame(anima);
    };
    giro.current = requestAnimationFrame(anima);
    return () => cancelAnimationFrame(giro.current);
  }, [suona]);

  /** Cambia la musica della bozza; conStoria = si può annullare. */
  const cambia = useCallback((fn, conStoria = true) => {
    setStoria((s) => {
      const nuovo = { ...s.presente, ...fn(s.presente) };
      return conStoria ? registra(s, nuovo) : { ...s, presente: nuovo };
    });
  }, []);

  const tap = useTapTempo((bpm) => cambia(() => ({ bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, bpm)) })));

  async function playStop() {
    const m = motore.current;
    if (m.inRiproduzione) {
      m.ferma();
      setSuona(false);
      setRec(false);
      return;
    }
    m.sblocca();
    await m.avvia(() => attuale.current, { brano: modo === 'brano' && attuale.current.struttura.length > 0 });
    setSuona(true);
  }

  /** Suona il brano dalla battuta (tocco su un blocco della barra o "Suona da qui"). */
  async function suonaDa(battuta) {
    const m = motore.current;
    m.sblocca();
    setModo('brano');
    await m.avvia(() => attuale.current, { brano: true, daBattuta: battuta });
    setSuona(true);
  }

  /** Giro o Brano: se sta suonando, riparte da capo nel modo scelto. */
  async function cambiaModo(nuovo) {
    setModo(nuovo);
    const m = motore.current;
    if (m.inRiproduzione) await m.avvia(() => attuale.current, { brano: nuovo === 'brano' });
  }

  async function premiRec() {
    if (rec) {
      setRec(false);
      return;
    }
    setRec(true);
    if (!motore.current.inRiproduzione) await playStop();
  }

  function premiPad(sid) {
    const m = motore.current;
    // il primo tocco prepara i suoni: appena pronti, suona
    if (m.suoni) m.suona(sid);
    else m.sblocca().then(() => m.suona(sid));
    m.sblocca();
    setAcceso(sid);
    setTimeout(() => setAcceso((x) => (x === sid ? null : x)), 120);
    if (rec && m.inRiproduzione) {
      const passo = m.passoDelColpo(attuale.current.bpm, attuale.current.swing);
      if (passo != null) cambia((p) => ({ passi: mettiColpo(p.passi, sid, passo) }));
    }
  }

  function toccaPasso(sid, i) {
    const m = motore.current;
    const pronti = m.sblocca();
    const accende = !attuale.current.passi[sid][i];
    cambia((p) => ({ passi: cambiaPasso(p.passi, sid, i) }));
    if (accende && !m.inRiproduzione) pronti.then(() => m.suona(sid));
  }

  /** "Usa come beat": calcola l'audio della bozza e lo mette nella Libreria (per scrivere e registrare sopra). */
  async function usaComeBeat() {
    setFoglio(null);
    setCalcolo('in corso');
    try {
      const bz = attuale.current;
      const { audio, durata } = await calcolaBozza(bz, GIRI_BEAT, 44100, { brano: true }); // con la struttura: tutto il brano
      const blob = encodeWav([audio.getChannelData(0)], audio.sampleRate);
      await nuovoBeat({ blob, mime: 'audio/wav', titolo: titolo.trim() || 'Bozza', produttore: '', bpm: bz.bpm, tonalita: bz.tonalita, durata });
      setCalcolo('fatto');
    } catch (e) {
      console.error(e);
      setCalcolo('errore');
    }
  }

  /** "Manda al producer": prepara l'audio (WAV) e le note (MIDI); poi un tocco apre la condivisione dell'iPhone. */
  async function preparaInvio() {
    setFoglio(null);
    setInvio('in corso');
    try {
      const bz = attuale.current;
      const nome = nomeFile(titolo.trim(), bz.bpm, bz.tonalita);
      const { audio } = await calcolaBozza(bz, 2, 44100, { brano: true });
      const wav = new File([encodeWav([audio.getChannelData(0)], audio.sampleRate)], nome + '.wav', { type: 'audio/wav' });
      const midi = new File([creaMidi({ ...bz, titolo: titolo.trim() }, 2, { brano: true })], nome + '.mid', { type: 'audio/midi' });
      setInvio({ wav, midi, nome });
    } catch (e) {
      console.error(e);
      setInvio('errore');
    }
  }

  // La condivisione deve partire da un tocco (Safari): per questo è un secondo passo.
  async function condividi() {
    const { wav, midi } = invio;
    const files = [wav, midi];
    try {
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, title: titolo.trim() || 'Bozza', text: `Bozza di beat: ${b.bpm} bpm, ${b.tonalita}. Il file .mid ha batteria, accordi, 808 e melodia su tracce separate${b.struttura.length ? ', con il nome di ogni parte del brano' : ''}.` });
        setInvio(null);
        return;
      }
    } catch (e) {
      if (e?.name === 'AbortError') return; // chiusa dall'utente
    }
    // senza condivisione: si scaricano i due file
    for (const file of files) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    setInvio(null);
  }

  function salvaTitolo() {
    if (salvata && titolo.trim() !== (salvata.titolo || '')) aggiornaBozza(id, { titolo: titolo.trim() });
  }

  async function esci() {
    salvaTitolo();
    clearTimeout(salva.current);
    daSalvare.current = false;
    if (b && vuota(b) && !titolo.trim()) await eliminaBozza(id);
    else if (b) await aggiornaBozza(id, b);
    navigate('/beat', { state: { scheda: 'bozze' } });
  }

  if (salvata === null) {
    return (
      <div className="pagina">
        <button className="tasto-testo" onClick={() => navigate('/beat', { state: { scheda: 'bozze' } })}>
          <Icona nome="indietro" size={20} /> Beat
        </button>
        <p className="vuoto">Questa bozza non esiste più.</p>
      </div>
    );
  }
  if (!b) return <div className="pagina" />;

  return (
    <div className="pagina pagina-pezzo pagina-bozza">
      <header className="testa testa-pezzo">
        <button className="tasto-testo" onClick={esci}>
          <Icona nome="indietro" size={20} /> Beat
        </button>
        <div className="testa-destra">
          <button className="tasto-icona" aria-label="Annulla l'ultima modifica" disabled={!storia.passato.length} onClick={() => setStoria(annulla)}>
            <Icona nome="annulla" />
          </button>
          <button className="tasto-icona" aria-label="Altro" onClick={() => setFoglio('menu')}>
            <Icona nome="altro" />
          </button>
        </div>
      </header>

      <input
        className="campo-titolo"
        value={titolo}
        onChange={(e) => setTitolo(e.target.value)}
        onBlur={salvaTitolo}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        placeholder="Bozza"
        enterKeyHint="done"
        autoComplete="off"
      />

      <div className="trasporto">
        <button className={`tasto-trasporto${suona ? ' attivo' : ''}`} onClick={playStop} aria-label={suona ? 'Ferma' : 'Suona'}>
          <Icona nome={suona ? 'stop' : 'play'} size={24} />
        </button>
        <button className={`bozza-rec${rec ? ' attivo' : ''}`} onClick={premiRec} aria-pressed={rec}>
          <span className="bozza-pallino" aria-hidden="true" /> REC
        </button>
        <div className="bpm">
          <button className="bpm-meno" aria-label="BPM meno uno" onClick={() => cambia((p) => ({ bpm: Math.max(BPM_MIN, p.bpm - 1) }))}>
            −
          </button>
          {scriviBpm != null ? (
            <input
              className="bpm-campo"
              inputMode="numeric"
              autoFocus
              value={scriviBpm}
              onChange={(e) => setScriviBpm(e.target.value.replace(/\D/g, '').slice(0, 3))}
              onBlur={() => {
                const n = Number(scriviBpm);
                if (n) cambia(() => ({ bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, n)) }));
                setScriviBpm(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              aria-label="BPM"
            />
          ) : (
            <button className="bpm-numero" onClick={() => setScriviBpm(String(b.bpm))} aria-label={`${b.bpm} BPM, tocca per scrivere`}>
              {b.bpm}
            </button>
          )}
          <button className="bpm-piu" aria-label="BPM più uno" onClick={() => cambia((p) => ({ bpm: Math.min(BPM_MAX, p.bpm + 1) }))}>
            +
          </button>
          <span className="bpm-sigla">BPM</span>
        </div>
        <button className="tasto-tap" onClick={tap}>
          Tap
        </button>
      </div>

      <div className="pad" aria-label="Pad">
        {SUONI.map((s) => (
          <button
            key={s.id}
            className={`pad-tasto${acceso === s.id ? ' acceso' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              premiPad(s.id);
            }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && premiPad(s.id)}
          >
            {s.nome}
          </button>
        ))}
      </div>
      <p className="nota-bozza">{rec ? 'Suona sui pad: ogni colpo va sul passo più vicino.' : 'Accendi REC per scrivere nella griglia suonando i pad.'}</p>

      <div className="griglia" role="grid" aria-label="Griglia da 16 passi">
        {SUONI.map((s) => (
          <div key={s.id} className="griglia-riga" role="row">
            <span className="griglia-nome">{s.nome}</span>
            <div className="griglia-passi">
              {Array.from({ length: PASSI }, (_, i) => {
                const v = b.passi[s.id][i];
                return (
                  <button
                    key={i}
                    role="gridcell"
                    className={`passo${v ? ' on' : ''}${i % 4 === 0 ? ' tempo' : ''}${passoOra === i ? ' ora' : ''}`}
                    aria-label={`${s.nome}, passo ${i + 1}${v ? ', acceso' : ''}`}
                    aria-pressed={!!v}
                    onClick={() => toccaPasso(s.id, i)}
                  >
                    {v > 1 ? `×${v}` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <label className="swing">
        <span className="etichetta">Swing</span>
        <input
          type="range"
          min={0}
          max={SWING_MAX}
          step={5}
          value={b.swing}
          onPointerDown={() => {
            swingNuovo.current = true;
          }}
          onChange={(e) => {
            // un trascinamento intero = un solo passo di Annulla
            cambia(() => ({ swing: Number(e.target.value) }), swingNuovo.current);
            swingNuovo.current = false;
          }}
        />
        <span className="swing-valore">{b.swing}%</span>
      </label>

      <div className="groove">
        <span className="etichetta">Parti da un groove</span>
        <div className="groove-lista">
          {ORDINE_GROOVE.map((g) => (
            <button key={g} className="groove-tasto" onClick={() => cambia(() => applicaGroove(g))}>
              {GROOVE[g].nome}
            </button>
          ))}
        </div>
      </div>

      <Armonia b={b} cambia={cambia} motore={motore} giroOra={giroOra} />
      <Melodia b={b} cambia={cambia} motore={motore} giroOra={giroOra} />
      <Mix b={b} cambia={cambia} />
      <Struttura b={b} cambia={cambia} modo={b.struttura.length ? modo : 'giro'} cambiaModo={cambiaModo} suonaDa={suonaDa} battutaOra={battutaBrano} />

      <button className="usa-beat" onClick={usaComeBeat} disabled={calcolo === 'in corso' || vuota(b)}>
        {calcolo === 'in corso' ? 'Preparo il beat…' : 'Usa come beat'}
      </button>
      <p className="nota-bozza">{b.struttura.length ? 'Tutto il brano, con la struttura, va nella Libreria' : 'Il beat va nella Libreria'}: lo scegli in un testo e ci registri sopra nello Studio.</p>
      <button className="manda-producer" onClick={preparaInvio} disabled={invio === 'in corso' || vuota(b)}>
        {invio === 'in corso' ? 'Preparo i file…' : 'Manda al producer'}
      </button>
      <p className="nota-bozza">Audio (.wav) e note (.mid): il producer le apre in FL Studio, Logic o Ableton.</p>

      <Foglio aperto={!!invio && invio !== 'in corso'} onChiudi={() => setInvio(null)} titolo={invio === 'errore' ? 'Non sono riuscito a preparare i file' : 'File pronti'}>
        {invio === 'errore' ? (
          <p className="foglio-nota">Riprova. Se succede ancora, chiudi le altre app: serve un po' di memoria.</p>
        ) : (
          <>
            <p className="foglio-nota">{invio?.nome}.wav e {invio?.nome}.mid</p>
            <button className="foglio-voce" onClick={condividi}>
              Condividi
            </button>
          </>
        )}
      </Foglio>

      <Foglio aperto={calcolo === 'fatto' || calcolo === 'errore'} onChiudi={() => setCalcolo(null)} titolo={calcolo === 'fatto' ? 'Beat nella Libreria' : 'Non sono riuscito a preparare il beat'}>
        {calcolo === 'fatto' ? (
          <>
            <p className="foglio-nota">{`${titolo.trim() || 'Bozza'} · ${b.bpm} bpm · ${b.tonalita}. Lo trovi in Beat, Libreria, e quando scegli il beat di un testo.`}</p>
            <button className="foglio-voce" onClick={() => navigate('/beat', { state: { scheda: 'libreria' } })}>
              Vai alla Libreria
            </button>
          </>
        ) : (
          <p className="foglio-nota">Riprova. Se succede ancora, chiudi le altre app e riprova: serve un po' di memoria.</p>
        )}
      </Foglio>

      <Foglio aperto={foglio === 'menu'} onChiudi={() => setFoglio(null)} titolo={titolo || 'Bozza'}>
        <button className="foglio-voce" onClick={() => setFoglio('svuota')} disabled={SUONI.every((s) => b.passi[s.id].every((v) => !v))}>
          Svuota la griglia
        </button>
        <button className="foglio-voce pericolo" onClick={() => setFoglio('elimina')}>
          Elimina la bozza
        </button>
      </Foglio>
      <Foglio aperto={foglio === 'svuota'} onChiudi={() => setFoglio(null)} titolo="Svuotare la griglia?">
        <button
          className="foglio-voce pericolo"
          onClick={() => {
            setFoglio(null);
            cambia((p) => ({ passi: Object.fromEntries(Object.keys(p.passi).map((k) => [k, Array(PASSI).fill(0)])) }));
          }}
        >
          Svuota
        </button>
        <p className="foglio-nota">Puoi sempre tornare indietro con Annulla.</p>
      </Foglio>
      <Foglio aperto={foglio === 'elimina'} onChiudi={() => setFoglio(null)} titolo="Eliminare la bozza?">
        <button
          className="foglio-voce pericolo"
          onClick={async () => {
            setFoglio(null);
            motore.current.ferma();
            clearTimeout(salva.current);
            daSalvare.current = false;
            await eliminaBozza(id);
            navigate('/beat', { state: { scheda: 'bozze' } });
          }}
        >
          Elimina
        </button>
        <p className="foglio-nota">Non si può recuperare.</p>
      </Foglio>
    </div>
  );
}
