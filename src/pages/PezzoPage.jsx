// Il foglio di un testo: titolo grande, poi solo le barre. Sopra la tastiera una striscia
// con beat, Sillabe, Rime della parola, Analizza e le sezioni.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, conDb, salvaPezzo, aggiornaPezzo, eliminaPezzo } from '../db/db.js';
import { importaBeat, scegliAudio } from '../db/beatDb.js';
import { conteggi, nomeFile } from '../lib/testo.js';
import { wordAt } from '../lib/rimario.js';
import { salvaFile } from '../lib/file.js';
import EditorTesto from '../components/EditorTesto.jsx';
import LettoreBeat from '../components/LettoreBeat.jsx';
import Rimario from '../components/Rimario.jsx';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';
import { useAvviso } from '../components/Avviso.jsx';
import { useSopraTastiera } from '../components/useSopraTastiera.js';

const ATTESA_SALVATAGGIO = 400; // ms dopo l'ultima lettera
const MODI = [
  ['rime', 'Rime'],
  ['assonanze', 'Assonanze'],
  ['multi', 'Multisillabe'],
];
const leggiPref = (k, d) => {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
};
const scriviPref = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignorato */
  }
};
// I tasti della striscia non tolgono il cursore dal testo (così la tastiera resta aperta).
const nonRubareFuoco = (e) => e.preventDefault();

export default function PezzoPage() {
  const { id: idTesto } = useParams();
  const id = Number(idTesto);
  const navigate = useNavigate();
  const location = useLocation();
  const [avviso, mostra] = useAvviso();
  const sollevo = useSopraTastiera();

  const [pezzo, setPezzo] = useState(undefined); // undefined = carico, null = non esiste
  const [testo, setTesto] = useState('');
  const [tit, setTit] = useState('');
  const [scrivendo, setScrivendo] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sceltaBeat, setSceltaBeat] = useState(false);
  const [conferma, setConferma] = useState(false);
  const [analizza, setAnalizza] = useState(false);
  const [modo, setModo] = useState(() => {
    const m = leggiPref('amit.rime', 'rime');
    return MODI.some(([k]) => k === m) ? m : 'rime';
  });
  const [sillabe, setSillabe] = useState(() => leggiPref('amit.sillabe2', '0') === '1');
  const [rimario, setRimario] = useState(null); // { parola, prima }

  const area = useRef(null);
  const campoTitolo = useRef(null);
  const timer = useRef(null);
  const ultimo = useRef({ titolo: '', testo: '' }); // da salvare se si esce prima del timer
  const cursore = useRef(0);
  const prossimoCursore = useRef(null);
  const striscia = useRef(null);

  const beat = useLiveQuery(() => (pezzo?.beatId ? db.beat.get(pezzo.beatId) : null), [pezzo?.beatId]);

  useEffect(() => {
    window.scrollTo(0, 0);
    let attivo = true;
    // Si mostra "non esiste più" solo se il testo non c'è davvero; se il database è staccato si riprova.
    const carica = Number.isInteger(id) ? conDb(() => db.pezzi.get(id)) : Promise.resolve(null);
    carica
      .catch(() => conDb(() => db.pezzi.get(id)))
      .catch(() => 'errore')
      .then((p) => {
        if (!attivo) return;
        if (p === 'errore') {
          mostra("Non riesco ad aprire il testo. Chiudi e riapri l'app: il testo è al sicuro.");
          return;
        }
        setPezzo(p || null);
        setTesto(p ? p.testo : '');
        setTit(p ? p.titolo || '' : '');
        ultimo.current = { titolo: p ? p.titolo || '' : '', testo: p ? p.testo : '' };
      });
    return () => {
      attivo = false;
    };
  }, [id]);

  // Cursore pronto sul titolo quando si crea un testo nuovo.
  useEffect(() => {
    if (pezzo && location.state?.nuovo && campoTitolo.current) {
      campoTitolo.current.focus();
    }
  }, [pezzo, location.state]);

  // Se si passa a un'altra app o si blocca il telefono, salva subito: iOS può chiudere l'app in background.
  useEffect(() => {
    const salvaSubito = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        salvaPezzo(id, ultimo.current);
      }
    };
    const seNascosta = () => {
      if (document.visibilityState === 'hidden') salvaSubito();
    };
    document.addEventListener('visibilitychange', seNascosta);
    window.addEventListener('pagehide', salvaSubito);
    return () => {
      document.removeEventListener('visibilitychange', seNascosta);
      window.removeEventListener('pagehide', salvaSubito);
      salvaSubito(); // uscendo dalla pagina
    };
  }, [id]);

  // Dopo aver inserito una parola dal rimario, il cursore va subito dopo.
  useLayoutEffect(() => {
    const p = prossimoCursore.current;
    if (p == null || !area.current) return;
    prossimoCursore.current = null;
    area.current.focus({ preventScroll: true });
    area.current.setSelectionRange(p, p);
  }, [testo]);

  function programmaSalvataggio(cambio) {
    ultimo.current = { ...ultimo.current, ...cambio };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      salvaPezzo(id, ultimo.current);
    }, ATTESA_SALVATAGGIO);
  }

  function scrivi(e) {
    setTesto(e.target.value);
    cursore.current = e.target.selectionStart;
    programmaSalvataggio({ testo: e.target.value });
    requestAnimationFrame(rigaInVista);
  }

  // iPhone tiene il cursore sopra la tastiera, ma non sa della striscia: se la riga ci finisce sotto, scorre un po'.
  function rigaInVista() {
    const vv = window.visualViewport;
    const el = area.current;
    if (!vv || !el || !striscia.current) return;
    const n = el.value.slice(0, el.selectionStart).split('\n').length - 1;
    const riga = el.parentElement?.querySelectorAll('.ed-sotto .ed-riga')[n];
    if (!riga) return;
    const fondo = riga.getBoundingClientRect().bottom;
    const visibile = vv.offsetTop + vv.height - striscia.current.offsetHeight - 8;
    if (fondo > visibile) window.scrollBy(0, fondo - visibile);
  }

  function scriviTitolo(e) {
    const valore = e.target.value.replace(/\n/g, ' ');
    setTit(valore);
    programmaSalvataggio({ titolo: valore });
  }

  function invioTitolo(e) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      area.current?.focus();
    }
  }

  async function salvaOra() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      await salvaPezzo(id, ultimo.current);
    }
  }

  function esciDalCampo() {
    setScrivendo(false);
    salvaOra();
  }

  function cambiaModo(m) {
    setModo(m);
    scriviPref('amit.rime', m);
  }

  function cambiaSillabe() {
    setSillabe(!sillabe);
    scriviPref('amit.sillabe2', sillabe ? '0' : '1');
  }

  function apriRimario() {
    const { word, prev } = wordAt(testo, cursore.current);
    setRimario({ parola: word, prima: prev });
  }

  // La parola scelta dal rimario va dove sei col cursore (con uno spazio se serve).
  function inserisci(parola) {
    setRimario(null);
    const pos = cursore.current;
    const prima = testo.slice(0, pos);
    const dopo = testo.slice(pos);
    const spazio = prima && !/\s$/.test(prima) ? ' ' : '';
    const nuovo = `${prima}${spazio}${parola}${dopo}`;
    prossimoCursore.current = pos + spazio.length + parola.length;
    cursore.current = prossimoCursore.current;
    setTesto(nuovo);
    programmaSalvataggio({ testo: nuovo });
  }

  // "Strofa" / "Ritornello": scrive l'etichetta su una riga da sola dove sei.
  function aggiungiSezione(nome) {
    const pos = cursore.current;
    const prima = testo.slice(0, pos);
    const dopo = testo.slice(pos);
    const pre = !prima.trim() ? '' : prima.endsWith('\n\n') ? '' : prima.endsWith('\n') ? '\n' : '\n\n';
    const ins = `${pre}${nome}\n`;
    const nuovo = prima + ins + (dopo.startsWith('\n') || !dopo ? dopo : `\n${dopo}`);
    prossimoCursore.current = prima.length + ins.length;
    cursore.current = prossimoCursore.current;
    setTesto(nuovo);
    programmaSalvataggio({ testo: nuovo });
  }

  async function scegliBeat(beatId) {
    setSceltaBeat(false);
    await aggiornaPezzo(id, { beatId });
    setPezzo((p) => ({ ...p, beatId }));
  }

  async function importa() {
    setSceltaBeat(false);
    const file = await scegliAudio();
    if (!file) return;
    mostra('Analizzo il beat…');
    try {
      const beatId = await importaBeat(file);
      await scegliBeat(beatId);
      mostra('Beat pronto.');
    } catch {
      mostra('Non riesco a leggere questo file audio.');
    }
  }

  async function cambiaFinito() {
    setMenu(false);
    await salvaOra();
    const finito = !pezzo.finito;
    await aggiornaPezzo(id, { finito: finito ? 1 : 0 });
    setPezzo({ ...pezzo, finito: finito ? 1 : 0 });
    mostra(finito ? 'Testo chiuso. Lo trovi nei Finiti.' : 'Riportato in lavorazione.');
  }

  async function esporta() {
    setMenu(false);
    // Niente attese prima della condivisione, altrimenti Safari la blocca; il salvataggio parte in parallelo.
    salvaOra();
    const contenuto = tit.trim() ? `${tit.trim()}\n\n${testo}` : testo;
    const esito = await salvaFile(nomeFile(tit), contenuto);
    if (esito === 'scaricato') mostra('File scaricato.');
  }

  async function elimina() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await eliminaPezzo(id);
    navigate('/', { replace: true });
  }

  const indietro = (
    <button className="tasto-testo" onClick={() => navigate('/')}>
      <Icona nome="indietro" size={20} /> Testi
    </button>
  );

  if (pezzo === undefined) {
    return (
      <div className="pagina">
        <header className="testa">{indietro}</header>
        {avviso}
      </div>
    );
  }
  if (pezzo === null) {
    return (
      <div className="pagina">
        <header className="testa">{indietro}</header>
        <p className="vuoto">Questo testo non esiste più.</p>
      </div>
    );
  }

  const { blocchi, righe } = conteggi(testo);

  return (
    <div className={`pagina pagina-pezzo${scrivendo ? ' scrivendo' : ''}`}>
      <header className="testa testa-pezzo">
        {indietro}
        <div className="testa-destra">
          {scrivendo ? (
            <button className="tasto-fine" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={() => document.activeElement?.blur()}>
              Fine
            </button>
          ) : (
            <button className="tasto-icona" aria-label="Altro" onClick={() => setMenu(true)}>
              <Icona nome="altro" />
            </button>
          )}
        </div>
      </header>

      {!!pezzo.finito && <div className="etichetta etichetta-finito">Finito</div>}
      <input
        ref={campoTitolo}
        className="campo-titolo"
        value={tit}
        onChange={scriviTitolo}
        onKeyDown={invioTitolo}
        onFocus={() => setScrivendo(true)}
        onBlur={esciDalCampo}
        placeholder="Titolo"
        enterKeyHint="next"
        autoCapitalize="sentences"
        autoComplete="off"
        spellCheck={false}
      />
      <div className="conta-barre">
        {righe} {righe === 1 ? 'barra' : 'barre'} · {blocchi} {blocchi === 1 ? 'blocco' : 'blocchi'}
        {beat ? ` · ${beat.titolo}` : ''}
      </div>
      <EditorTesto
        ref={area}
        testo={testo}
        onChange={scrivi}
        onFocus={() => setScrivendo(true)}
        onBlur={esciDalCampo}
        onSelect={(e) => {
          cursore.current = e.target.selectionStart;
        }}
        modo={analizza ? modo : 'no'}
        sillabe={sillabe}
      />

      <div className="striscia" ref={striscia} style={{ transform: `translateY(${-sollevo}px)` }}>
        {analizza && (
          <div className="striscia-riga analisi" role="radiogroup" aria-label="Cosa evidenziare">
            {MODI.map(([k, n]) => (
              <button key={k} role="radio" aria-checked={modo === k} className={`pillola${modo === k ? ' on' : ''}`} onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={() => cambiaModo(k)}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="striscia-riga">
          <LettoreBeat beat={beat} onScegli={() => setSceltaBeat(true)} />
          <button className={`pillola${analizza ? ' on' : ''}`} onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={() => setAnalizza(!analizza)} aria-pressed={analizza}>
            Analizza
          </button>
          <button className={`pillola${sillabe ? ' on' : ''}`} onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={cambiaSillabe} aria-pressed={sillabe}>
            Sillabe
          </button>
          <button className="pillola" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={apriRimario}>
            <Icona nome="rime" size={15} /> Rime della parola
          </button>
          <button className="pillola" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={() => aggiungiSezione('Strofa')}>
            + Strofa
          </button>
          <button className="pillola" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={() => aggiungiSezione('Ritornello')}>
            + Ritornello
          </button>
        </div>
      </div>

      {avviso}

      <Rimario aperto={!!rimario} parola={rimario?.parola} prima={rimario?.prima} onChiudi={() => setRimario(null)} onScegli={inserisci} />

      <Foglio aperto={sceltaBeat} onChiudi={() => setSceltaBeat(false)} titolo="Su che beat scrivi">
        <SceltaBeat attuale={pezzo.beatId} onScegli={scegliBeat} onImporta={importa} />
      </Foglio>

      <Foglio aperto={menu} onChiudi={() => setMenu(false)}>
        <button className="foglio-voce" onClick={cambiaFinito}>
          {pezzo.finito ? 'Riporta in lavorazione' : 'Segna come finito'}
        </button>
        <button className="foglio-voce" onClick={esporta}>
          Salva il testo su File
        </button>
        <button
          className="foglio-voce pericolo"
          onClick={() => {
            setMenu(false);
            setConferma(true);
          }}
        >
          Elimina il testo
        </button>
      </Foglio>

      <Foglio aperto={conferma} onChiudi={() => setConferma(false)} titolo="Eliminare questo testo? Non si può recuperare.">
        <button className="foglio-voce pericolo" onClick={elimina}>
          Elimina per sempre
        </button>
      </Foglio>
    </div>
  );
}

function SceltaBeat({ attuale, onScegli, onImporta }) {
  const beat = useLiveQuery(() => db.beat.orderBy('creata').reverse().toArray(), []);
  return (
    <div className="scelta-beat">
      <button className="foglio-voce" onClick={onImporta}>
        Importa un beat dal telefono
      </button>
      {beat?.map((b) => (
        <button key={b.id} className={`foglio-voce voce-beat${b.id === attuale ? ' scelto' : ''}`} onClick={() => onScegli(b.id)}>
          {b.titolo}
          <span className="voce-info">
            {[b.produttore && `prod. ${b.produttore}`, b.bpm && `${b.bpm} bpm`, b.tonalita].filter(Boolean).join(' · ')}
            {b.id === attuale ? ' · in uso' : ''}
          </span>
        </button>
      ))}
      {attuale && (
        <button className="foglio-voce tenue" onClick={() => onScegli(null)}>
          Togli il beat da questo testo
        </button>
      )}
    </div>
  );
}
