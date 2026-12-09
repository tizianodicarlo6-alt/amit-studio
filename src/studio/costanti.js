// Costanti dello Studio (dalla V2): tempi, ruoli delle take, nomi delle sezioni.
export const formatTime = (sec) => {
  if (!Number.isFinite(sec)) sec = 0;
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const ROLES = [
  { id: 'main', label: 'Voce' },
  { id: 'double', label: 'Doppia' },
  { id: 'adlib', label: 'Adlib' },
];
export const roleLabel = (id) => ROLES.find((r) => r.id === (id || 'main'))?.label || 'Voce';

const SECTION_TYPES = { intro: 'Intro', strofa: 'Strofa', ritornello: 'Ritornello', bridge: 'Bridge', outro: 'Outro' };
export const sectionLabel = (id) => SECTION_TYPES[id] || 'Sezione';
