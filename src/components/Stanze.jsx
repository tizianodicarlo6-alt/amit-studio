// Le tre stanze in fila: Beat a sinistra, Testi al centro, Studio a destra.
// Ci si sposta scorrendo col dito o toccando i nomi in basso; l'indirizzo segue la stanza in vista.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAvviso } from './Avviso.jsx';
import TestiPage from '../pages/TestiPage.jsx';
import BeatPage from '../pages/BeatPage.jsx';
import StudioPage from '../pages/StudioPage.jsx';

const STANZE = [
  { percorso: '/beat', nome: 'Beat' },
  { percorso: '/', nome: 'Testi' },
  { percorso: '/studio', nome: 'Studio' },
];
const indiceDa = (p) => {
  const i = STANZE.findIndex((s) => s.percorso === p);
  return i < 0 ? 1 : i;
};

export default function Stanze() {
  const location = useLocation();
  const navigate = useNavigate();
  const [avviso, mostra] = useAvviso();
  const fila = useRef(null);
  const primo = useRef(true);
  const fermo = useRef(null);
  const indice = indiceDa(location.pathname);
  const [pos, setPos] = useState(indice); // posizione continua, per la lineetta che scorre

  // Quando cambia la stanza (tocco in basso o indirizzo), la fila scorre lì.
  useLayoutEffect(() => {
    const el = fila.current;
    if (!el) return;
    const left = indice * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) < 2) return;
    el.scrollTo({ left, behavior: primo.current ? 'instant' : 'smooth' });
    primo.current = false;
  }, [indice]);

  useEffect(() => {
    primo.current = false;
    window.scrollTo(0, 0); // tornando da un testo lungo, la pagina riparte da capo
    const riallinea = () => {
      const el = fila.current;
      if (el) el.scrollTo({ left: indiceDa(window.location.hash.slice(1) || '/') * el.clientWidth, behavior: 'instant' });
    };
    window.addEventListener('resize', riallinea);
    return () => {
      window.removeEventListener('resize', riallinea);
      clearTimeout(fermo.current);
    };
  }, []);

  function scorre() {
    const el = fila.current;
    if (!el) return;
    setPos(el.scrollLeft / el.clientWidth);
    clearTimeout(fermo.current);
    fermo.current = setTimeout(() => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      const dest = STANZE[i]?.percorso;
      if (dest && dest !== location.pathname) navigate(dest, { replace: true });
    }, 140);
  }

  return (
    <>
      <main className="fila" ref={fila} onScroll={scorre}>
        <BeatPage attiva={indice === 0} mostra={mostra} />
        <TestiPage attiva={indice === 1} mostra={mostra} />
        <StudioPage attiva={indice === 2} mostra={mostra} />
      </main>
      <nav className="nav-stanze" aria-label="Stanze">
        <span className="nav-lineetta" style={{ transform: `translateX(${pos * 100}%)` }} aria-hidden="true" />
        {STANZE.map((s, i) => (
          <button
            key={s.percorso}
            className={`nav-stanza${i === indice ? ' attiva' : ''}`}
            aria-current={i === indice ? 'page' : undefined}
            onClick={() => navigate(s.percorso, { replace: true })}
          >
            {s.nome}
          </button>
        ))}
      </nav>
      {avviso}
    </>
  );
}
