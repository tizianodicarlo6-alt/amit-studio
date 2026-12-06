// Icone semplici disegnate a mano (niente emoji).
const PERCORSI = {
  nuova: 'M12 5v14M5 12h14',
  indietro: 'M15 5l-7 7 7 7',
  altro: 'M5 12h.01M12 12h.01M19 12h.01',
  cerca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  chiudi: 'M6 6l12 12M18 6L6 18',
};

export default function Icona({ nome, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={nome === 'altro' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PERCORSI[nome]} />
    </svg>
  );
}
