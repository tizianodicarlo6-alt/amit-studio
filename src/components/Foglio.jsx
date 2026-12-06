// Foglio che sale dal basso, per menu e conferme (su iPhone le finestre confirm() non vanno bene).
export default function Foglio({ aperto, onChiudi, titolo, children }) {
  if (!aperto) return null;
  return (
    <div className="foglio-sfondo" onClick={onChiudi}>
      <div className="foglio" role="dialog" aria-label={titolo} onClick={(e) => e.stopPropagation()}>
        {titolo && <div className="foglio-titolo">{titolo}</div>}
        {children}
        <button className="foglio-voce foglio-annulla" onClick={onChiudi}>
          Annulla
        </button>
      </div>
    </div>
  );
}
