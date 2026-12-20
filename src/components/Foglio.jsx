// Foglio che sale dal basso, per menu e conferme (su iPhone le finestre confirm() non vanno bene).
// Si disegna direttamente nel <body>: dentro una pagina con animazione (transform) "position: fixed" si attacca
// alla pagina invece che allo schermo, e su una pagina lunga il foglio finiva fuori vista (20/12/2026, Beat).
import { createPortal } from 'react-dom';

export default function Foglio({ aperto, onChiudi, titolo, children }) {
  if (!aperto) return null;
  return createPortal(
    <div className="foglio-sfondo" onClick={onChiudi}>
      <div className="foglio" role="dialog" aria-label={titolo} onClick={(e) => e.stopPropagation()}>
        {titolo && <div className="foglio-titolo">{titolo}</div>}
        {children}
        <button className="foglio-voce foglio-annulla" onClick={onChiudi}>
          Annulla
        </button>
      </div>
    </div>,
    document.body,
  );
}
