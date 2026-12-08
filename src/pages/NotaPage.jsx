import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { db, salvaNota, segnaFinita, eliminaNota } from '../db/db.js';
import { conteggi, nomeFile } from '../lib/testo.js';
import { salvaFile } from '../lib/file.js';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';

const ATTESA_SALVATAGGIO = 400; // ms dopo l'ultima lettera

export default function NotaPage() {
  const { id: idTesto } = useParams();
  const id = Number(idTesto);
  const navigate = useNavigate();
  const location = useLocation();

  const [nota, setNota] = useState(undefined); // undefined = carico, null = non esiste
  const [testo, setTesto] = useState('');
  const [tit, setTit] = useState('');
  const [menu, setMenu] = useState(false);
  const [conferma, setConferma] = useState(false);
  const [avviso, setAvviso] = useState('');

  const area = useRef(null);
  const campoTitolo = useRef(null);
  const timer = useRef(null);
  const ultimo = useRef({ titolo: '', testo: '' }); // da salvare se si esce prima del timer

  useEffect(() => {
    let attivo = true;
    const carica = Number.isInteger(id) ? db.note.get(id) : Promise.resolve(null);
    carica
      .catch(() => null)
      .then((n) => {
        if (!attivo) return;
        setNota(n || null);
        setTesto(n ? n.testo : '');
        setTit(n ? n.titolo || '' : '');
        ultimo.current = { titolo: n ? n.titolo || '' : '', testo: n ? n.testo : '' };
      });
    return () => {
      attivo = false;
    };
  }, [id]);

  // Cursore pronto sul titolo quando si crea una nota nuova.
  useEffect(() => {
    if (nota && location.state?.nuova && campoTitolo.current) {
      campoTitolo.current.focus();
    }
  }, [nota, location.state]);

  // Se si passa a un'altra app o si blocca il telefono, salva subito: iOS può chiudere l'app in background.
  useEffect(() => {
    const salvaSeNascosta = () => {
      if (document.visibilityState === 'hidden' && timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        salvaNota(id, ultimo.current);
      }
    };
    const salvaUscendo = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        salvaNota(id, ultimo.current);
      }
    };
    document.addEventListener('visibilitychange', salvaSeNascosta);
    window.addEventListener('pagehide', salvaUscendo);
    return () => {
      document.removeEventListener('visibilitychange', salvaSeNascosta);
      window.removeEventListener('pagehide', salvaUscendo);
    };
  }, [id]);

  // Uscendo: salva subito quello che resta (le note vuote le toglie la lista).
  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        salvaNota(id, ultimo.current);
      }
    };
  }, [id]);

  function programmaSalvataggio(cambio) {
    ultimo.current = { ...ultimo.current, ...cambio };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      salvaNota(id, ultimo.current);
    }, ATTESA_SALVATAGGIO);
  }

  function scrivi(e) {
    setTesto(e.target.value);
    programmaSalvataggio({ testo: e.target.value });
  }

  function scriviTitolo(e) {
    const valore = e.target.value.replace(/\n/g, ' ');
    setTit(valore);
    programmaSalvataggio({ titolo: valore });
  }

  // Invio nel titolo porta alle barre.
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
      await salvaNota(id, ultimo.current);
    }
  }

  function indietro() {
    navigate(nota?.finita ? '/finiti' : '/');
  }

  async function cambiaFinita() {
    setMenu(false);
    await salvaOra();
    const finita = !nota.finita;
    await segnaFinita(id, finita);
    setNota({ ...nota, finita: finita ? 1 : 0 });
    mostra(finita ? 'Spostato nei Testi finiti.' : 'Riportato nelle Note.');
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
    await eliminaNota(id);
    navigate(nota?.finita ? '/finiti' : '/', { replace: true });
  }

  function mostra(t) {
    setAvviso(t);
    setTimeout(() => setAvviso(''), 2500);
  }

  if (nota === undefined) return <div className="pagina" />;
  if (nota === null) {
    return (
      <div className="pagina">
        <header className="testata">
          <button className="tasto-testo etichetta" onClick={() => navigate('/')}>
            <Icona nome="indietro" size={18} /> Testi
          </button>
        </header>
        <p className="vuoto">Questa nota non esiste più.</p>
      </div>
    );
  }

  const { blocchi, righe } = conteggi(testo);

  return (
    <div className="pagina pagina-nota">
      <header className="testata">
        <button className="tasto-testo etichetta" onClick={indietro}>
          <Icona nome="indietro" size={18} /> {nota.finita ? 'Finiti' : 'Testi'}
        </button>
        <button className="tasto-icona" aria-label="Altro" onClick={() => setMenu(true)}>
          <Icona nome="altro" />
        </button>
      </header>

      {!!nota.finita && <div className="etichetta-finito etichetta">Testo finito</div>}

      <input
        ref={campoTitolo}
        className="campo-titolo"
        value={tit}
        onChange={scriviTitolo}
        onKeyDown={invioTitolo}
        onBlur={salvaOra}
        placeholder="Titolo"
        enterKeyHint="next"
        autoCapitalize="sentences"
        autoComplete="off"
        spellCheck={false}
      />

      <textarea
        ref={area}
        className="editor"
        value={testo}
        onChange={scrivi}
        onBlur={salvaOra}
        placeholder={'Scrivi la prima quartina.\nLascia una riga vuota per iniziare un nuovo blocco.'}
        autoCapitalize="sentences"
        spellCheck={false}
      />

      <footer className="piede etichetta">
        {blocchi} {blocchi === 1 ? 'blocco' : 'blocchi'} · {righe} {righe === 1 ? 'barra' : 'barre'}
      </footer>

      {avviso && <div className="avviso" role="status">{avviso}</div>}

      <Foglio aperto={menu} onChiudi={() => setMenu(false)}>
        <button className="foglio-voce" onClick={cambiaFinita}>
          {nota.finita ? 'Riporta nelle Note' : 'Segna come finito'}
        </button>
        <button className="foglio-voce" onClick={esporta}>
          Salva su File
        </button>
        <button
          className="foglio-voce pericolo"
          onClick={() => {
            setMenu(false);
            setConferma(true);
          }}
        >
          Elimina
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
