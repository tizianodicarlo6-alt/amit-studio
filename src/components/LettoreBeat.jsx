// Il beat che gira in loop mentre scrivi, piccolo, nella striscia sopra la tastiera.
// Usa <audio>: su iPhone suona anche col tasto silenzioso.
import { useEffect, useRef, useState } from 'react';
import { leggiAudio } from '../db/db.js';
import Icona from './Icona.jsx';

export default function LettoreBeat({ beat, onScegli }) {
  const audio = useRef(null);
  const [url, setUrl] = useState('');
  const [suona, setSuona] = useState(false);

  useEffect(() => {
    let u = '';
    let attivo = true;
    setSuona(false);
    if (beat?.audioId) {
      leggiAudio(beat.audioId).then((a) => {
        if (attivo && a) {
          u = URL.createObjectURL(a.blob);
          setUrl(u);
        }
      });
    }
    return () => {
      attivo = false;
      if (u) URL.revokeObjectURL(u);
      setUrl('');
    };
  }, [beat?.audioId]);

  // play() deve partire dentro il tocco, senza attese.
  function premi() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      a.play().then(() => setSuona(true)).catch(() => setSuona(false));
    } else {
      a.pause();
      setSuona(false);
    }
  }

  const nonRubareFuoco = (e) => e.preventDefault(); // la tastiera resta aperta

  if (!beat) {
    return (
      <button className="pillola" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={onScegli}>
        <Icona nome="beat" size={15} /> Beat
      </button>
    );
  }

  return (
    <div className={`pillola pillola-beat${suona ? ' suona' : ''}`}>
      <button className="mini-play" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={premi} disabled={!url} aria-label={suona ? 'Ferma il beat' : 'Fai partire il beat'}>
        <Icona nome={suona ? 'stop' : 'play'} size={13} />
      </button>
      <button className="pillola-nome" onPointerDown={nonRubareFuoco} onMouseDown={nonRubareFuoco} onClick={onScegli}>
        {beat.bpm ? `${beat.bpm} BPM` : beat.titolo}
      </button>
      {url && <audio ref={audio} src={url} loop playsInline preload="auto" onPause={() => setSuona(false)} />}
    </div>
  );
}
