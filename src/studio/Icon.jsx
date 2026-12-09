// Le icone dello Studio: i nomi della V2 portati sulle icone disegnate a mano di Amit (Icona.jsx).
import Icona from '../components/Icona.jsx';

const NOMI = { back: 'indietro', x: 'chiudi', trash: 'elimina', share: 'condividi', download: 'importa', beat: 'beat', mic: 'mic', tracce: 'pezzi', gear: 'altro', up: 'su', down: 'giu' };

export default function Icon({ name, size = 22 }) {
  return <Icona nome={NOMI[name] || name} size={size} />;
}
