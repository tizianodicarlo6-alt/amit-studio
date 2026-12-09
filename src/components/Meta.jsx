// Informazioni brevi una accanto all'altra (data, barre, bpm…), separate dallo spazio, senza puntini.
export default function Meta({ parti, className = '' }) {
  const p = parti.filter(Boolean);
  if (!p.length) return null;
  return (
    <span className={`meta ${className}`}>
      {p.map((x, i) => (
        <span key={i}>{x}</span>
      ))}
    </span>
  );
}
