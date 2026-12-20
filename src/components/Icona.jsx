// Icone semplici disegnate a mano (niente emoji, niente set di serie).
const PERCORSI = {
  nuova: 'M12 5v14M5 12h14',
  indietro: 'M15 5l-7 7 7 7',
  altro: 'M5 12h.01M12 12h.01M19 12h.01',
  cerca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  chiudi: 'M6 6l12 12M18 6L6 18',
  // stanze
  pezzi: 'M5 4h10l4 4v12H5zM15 4v4h4M8 12h8M8 16h6',
  ispirazione: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  beat: 'M4 18V9M9 18V5M14 18v-7M19 18V8',
  tu: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5',
  // azioni
  play: 'M7 5l12 7-12 7z',
  stop: 'M7 7h10v10H7z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  rime: 'M4 7h8M4 12h12M4 17h8M17 15l2 2 2-2M19 17V7',
  importa: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  giu: 'M6 9l6 6 6-6',
  su: 'M6 15l6-6 6 6',
  elimina: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  condividi: 'M12 15V4M7 9l5-5 5 5M5 14v6h14v-6',
  spunta: 'M5 12l5 5 9-10',
  annulla: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  cuffie: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z',
};

export default function Icona({ nome, size = 22, spessore }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={spessore || (nome === 'altro' ? 3 : 2)} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PERCORSI[nome]} />
    </svg>
  );
}
