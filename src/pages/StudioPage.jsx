// Stanza Studio (a destra): un grande REC. Per ora registra vocali e provini al volo;
// nella prossima tappa arrivano il beat sotto, il testo che scorre, le tracce a un tocco e il mix.
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuovaIdeaVocale, eliminaIdea, leggiAudio } from '../db/db.js';
import { dataBreve } from '../lib/testo.js';
import { useRecorder } from '../components/useRecorder.js';
import Pannello from '../components/Pannello.jsx';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';

const tempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const BARRE = 40;

export default function StudioPage({ mostra }) {
  // Se lasci lo Studio mentre registri, il vocale si salva lo stesso.
  const rec = useRecorder((r) => {
    nuovaIdeaVocale({ blob: r.blob, mime: r.mime, durata: r.duration }).catch(() => {});
  });
  const tela = useRef(null);
  const ctx = useRef(null);
  const salvando = useRef(false);
  const [scelto, setScelto] = useState(null);
  const vocali = useLiveQuery(() => db.idee.orderBy('creata').reverse().filter((i) => i.tipo === 'vocale').toArray(), []);

  const registrando = rec.state === 'recording' || rec.state === 'starting';

  // Il REC: l'audio del telefono va acceso dentro il tocco, poi parte la registrazione.
  function premi() {
    if (registrando) return rec.stop();
    if (nonSalvata) return salva();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !ctx.current) ctx.current = new AC();
      ctx.current?.resume?.();
    } catch {
      ctx.current = null; // l'onda è solo un di più: si registra lo stesso
    }
    rec.start();
  }

  // L'onda della voce, disegnata dal vivo mentre registri.
  useEffect(() => {
    if (rec.state !== 'recording' || !ctx.current || !tela.current) return undefined;
    const stream = rec.getStream();
    if (!stream) return undefined;
    let fermo = false;
    let sorgente;
    let analisi;
    try {
      sorgente = ctx.current.createMediaStreamSource(stream);
      analisi = ctx.current.createAnalyser();
      analisi.fftSize = 512;
      sorgente.connect(analisi);
    } catch {
      return undefined;
    }
    const dati = new Uint8Array(analisi.fftSize);
    const livelli = new Array(BARRE).fill(0);
    const c = tela.current;
    const g = c.getContext('2d');
    let ultimo = 0;
    const disegna = (t) => {
      if (fermo) return;
      if (t - ultimo > 60) {
        ultimo = t;
        analisi.getByteTimeDomainData(dati);
        let somma = 0;
        for (const v of dati) somma += ((v - 128) / 128) ** 2;
        livelli.shift();
        livelli.push(Math.min(1, Math.sqrt(somma / dati.length) * 4));
      }
      const w = (c.width = c.clientWidth * 2);
      const h = (c.height = c.clientHeight * 2);
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#f4f1ea';
      const passo = w / BARRE;
      livelli.forEach((l, i) => {
        const bh = Math.max(4, l * h);
        g.globalAlpha = 0.35 + (i / BARRE) * 0.65;
        const x = i * passo + passo * 0.2;
        if (g.roundRect) {
          g.beginPath();
          g.roundRect(x, (h - bh) / 2, passo * 0.6, bh, passo * 0.3);
          g.fill();
        } else g.fillRect(x, (h - bh) / 2, passo * 0.6, bh);
      });
      requestAnimationFrame(disegna);
    };
    requestAnimationFrame(disegna);
    return () => {
      fermo = true;
      try {
        sorgente.disconnect();
      } catch {
        /* ignorato */
      }
    };
  }, [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quando la registrazione è pronta, si salva subito: un provino non si deve perdere.
  // Se il salvataggio non riesce, la registrazione resta qui e si può riprovare.
  const [nonSalvata, setNonSalvata] = useState(false);
  function salva() {
    if (!rec.result || salvando.current) return;
    salvando.current = true;
    setNonSalvata(false);
    nuovaIdeaVocale({ blob: rec.result.blob, mime: rec.result.mime, durata: rec.result.duration })
      .then(() => {
        rec.reset();
        mostra('Salvato. Lo trovi qui sotto e tra le idee in Testi.');
      })
      .catch(() => {
        setNonSalvata(true);
        mostra('Non riesco a salvare la registrazione. Riprova.');
      })
      .finally(() => {
        salvando.current = false;
      });
  }
  useEffect(() => {
    if (rec.state === 'done' && rec.result) salva();
  }, [rec.state, rec.result]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Pannello titolo="Studio" sopra={<span className="etichetta">Voce e provini</span>}>
      <div className={`banco${registrando ? ' acceso' : ''}`}>
        <canvas ref={tela} className="onda" aria-hidden="true" />
        <div className="banco-tempo">{registrando ? tempo(rec.seconds) : nonSalvata ? 'Non salvata' : 'Pronto'}</div>
        <button className="tasto-rec" onClick={premi} aria-label={registrando ? 'Ferma e salva' : 'Registra'}>
          <span className="rec-cuore" />
        </button>
        <div className="etichetta">{registrando ? 'Tocca per fermare e salvare' : nonSalvata ? 'Tocca per riprovare a salvare' : 'Tocca per registrare'}</div>
        {rec.error && <p className="foglio-nota errore">{rec.error}</p>}
      </div>

      <p className="nota-studio">
        Prossima tappa: il beat sotto la voce, il testo che scorre, le tracce Voce, Doppia e Adlib a un tocco, e il mix.
      </p>

      {vocali?.length > 0 && (
        <>
          <div className="etichetta titoletto">Registrazioni</div>
          <ul className="lista">
            {vocali.map((v) => (
              <RigaVocale key={v.id} vocale={v} onAltro={() => setScelto(v)} />
            ))}
          </ul>
        </>
      )}

      <Foglio aperto={!!scelto} onChiudi={() => setScelto(null)} titolo="Registrazione">
        <button
          className="foglio-voce pericolo"
          onClick={async () => {
            const v = scelto;
            setScelto(null);
            await eliminaIdea(v);
            mostra('Registrazione eliminata.');
          }}
        >
          Elimina la registrazione
        </button>
      </Foglio>
    </Pannello>
  );
}

function RigaVocale({ vocale, onAltro }) {
  const audio = useRef(null);
  const [url, setUrl] = useState('');
  const [suona, setSuona] = useState(false);

  useEffect(() => {
    let u = '';
    let attivo = true;
    leggiAudio(vocale.audioId).then((a) => {
      if (attivo && a) {
        u = URL.createObjectURL(a.blob);
        setUrl(u);
      }
    });
    return () => {
      attivo = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [vocale.audioId]);

  function premi() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      document.querySelectorAll('audio').forEach((x) => x !== a && x.pause());
      a.play().then(() => setSuona(true)).catch(() => setSuona(false));
    } else a.pause();
  }

  return (
    <li className="riga-beat">
      <button className="tasto-play" onClick={premi} disabled={!url} aria-label={suona ? 'Ferma' : 'Ascolta'}>
        <Icona nome={suona ? 'stop' : 'play'} size={16} />
      </button>
      <div className="riga-beat-info">
        <div className="voce-titolo">Vocale {tempo(vocale.durata || 0)}</div>
        <div className="voce-info">{dataBreve(vocale.creata)}</div>
      </div>
      <button className="tasto-icona" aria-label="Altro" onClick={onAltro}>
        <Icona nome="altro" />
      </button>
      {url && <audio ref={audio} src={url} playsInline preload="none" onPause={() => setSuona(false)} onEnded={() => setSuona(false)} />}
    </li>
  );
}
