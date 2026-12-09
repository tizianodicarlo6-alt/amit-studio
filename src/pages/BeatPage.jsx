// Stanza Beat (a sinistra): la tua libreria di beat e (prossima tappa) pad e griglia per fare una bozza.
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, eliminaBeat, leggiAudio } from '../db/db.js';
import { importaBeat, scegliAudio } from '../db/beatDb.js';
import Pannello from '../components/Pannello.jsx';
import Foglio from '../components/Foglio.jsx';
import Icona from '../components/Icona.jsx';

const minuti = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export default function BeatPage({ mostra }) {
  const [scheda, setScheda] = useState('libreria');
  const [lavoro, setLavoro] = useState(false);
  const [scelto, setScelto] = useState(null);
  const beat = useLiveQuery(() => db.beat.orderBy('creata').reverse().toArray(), []);

  async function importa() {
    const file = await scegliAudio();
    if (!file) return;
    setLavoro(true);
    try {
      await importaBeat(file);
      mostra('Beat aggiunto. BPM e tonalità trovati da soli: controllali.');
    } catch {
      mostra('Non riesco a leggere questo file audio.');
    } finally {
      setLavoro(false);
    }
  }

  return (
    <Pannello titolo="Beat" sopra={<span className="etichetta">{beat?.length || 0} nella libreria</span>}>
      <div className="interruttore" role="tablist" aria-label="Beat">
        <span className="interruttore-cursore" style={{ transform: scheda === 'bozze' ? 'translateX(100%)' : 'none' }} aria-hidden="true" />
        <button role="tab" aria-selected={scheda === 'libreria'} className={scheda === 'libreria' ? 'on' : ''} onClick={() => setScheda('libreria')}>
          Libreria
        </button>
        <button role="tab" aria-selected={scheda === 'bozze'} className={scheda === 'bozze' ? 'on' : ''} onClick={() => setScheda('bozze')}>
          Fai un beat
        </button>
      </div>

      {scheda === 'libreria' && (
        <>
          <button className="tasto-pieno largo" onClick={importa} disabled={lavoro}>
            <Icona nome="importa" size={18} /> {lavoro ? 'Analizzo il beat…' : 'Importa un beat dal telefono'}
          </button>
          <ul className="lista">
            {beat?.map((b) => (
              <RigaBeat key={b.id} beat={b} onAltro={() => setScelto(b)} />
            ))}
          </ul>
          {beat && beat.length === 0 && (
            <p className="vuoto">
              Importa i beat che ti mandano i producer (mp3, wav, m4a). Restano sul telefono e li usi per scrivere e
              registrare.
            </p>
          )}
        </>
      )}

      {scheda === 'bozze' && (
        <div className="in-arrivo">
          <p>
            Qui suonerai i pad col dito, a tempo, e quello che suoni finirà nella griglia da 16 passi, dove lo sistemi.
            Poi 808 con le note, BPM, e "Manda al producer".
          </p>
          <p className="etichetta">In costruzione</p>
        </div>
      )}

      <Foglio aperto={!!scelto} onChiudi={() => setScelto(null)} titolo={scelto?.titolo}>
        <button
          className="foglio-voce pericolo"
          onClick={async () => {
            const b = scelto;
            setScelto(null);
            await eliminaBeat(b);
            mostra('Beat eliminato.');
          }}
        >
          Elimina il beat
        </button>
        <p className="foglio-nota">I pezzi che lo usavano restano, solo senza beat.</p>
      </Foglio>
    </Pannello>
  );
}

// Un beat in elenco, con il suo tasto play. Si prepara il file prima, così play() parte dentro il tocco.
function RigaBeat({ beat, onAltro }) {
  const audio = useRef(null);
  const [url, setUrl] = useState('');
  const [suona, setSuona] = useState(false);

  useEffect(() => {
    let u = '';
    let attivo = true;
    leggiAudio(beat.audioId).then((a) => {
      if (attivo && a) {
        u = URL.createObjectURL(a.blob);
        setUrl(u);
      }
    });
    return () => {
      attivo = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [beat.audioId]);

  function premi() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      // un solo beat alla volta
      document.querySelectorAll('audio').forEach((x) => x !== a && x.pause());
      a.play().then(() => setSuona(true)).catch(() => setSuona(false));
    } else a.pause();
  }

  return (
    <li className="riga-beat">
      <button className="tasto-play" onClick={premi} disabled={!url} aria-label={suona ? 'Ferma' : 'Ascolta'}>
        <Icona nome={suona ? 'stop' : 'play'} size={18} />
      </button>
      <div className="riga-beat-info">
        <div className="voce-titolo">{beat.titolo}</div>
        <div className="etichetta voce-info">
          {[beat.produttore && `prod. ${beat.produttore}`, beat.bpm && `${beat.bpm} bpm`, beat.tonalita, beat.durata && minuti(beat.durata)]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <button className="tasto-icona" aria-label="Altro" onClick={onAltro}>
        <Icona nome="altro" />
      </button>
      {url && <audio ref={audio} src={url} playsInline preload="none" onPause={() => setSuona(false)} onEnded={() => setSuona(false)} />}
    </li>
  );
}
