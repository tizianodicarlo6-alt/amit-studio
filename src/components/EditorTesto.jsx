// L'editor del testo: si scrive in un campo trasparente, e sotto si disegna lo stesso testo
// con le rime colorate, le sillabe a destra e le etichette di sezione (tecnica presa dalla V2).
import { forwardRef, memo, useMemo } from 'react';
import { analyzeRhymes, countLineSyllables, multiColors, multiKeys, tokenizeLine } from '../lib/italiano.js';
import { etichettaSezione } from '../lib/testo.js';

// Colori delle rime: vengono dal testo, non dal marchio (l'interfaccia resta in bianco e nero).
export const COLORI_RIME = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#e599f7', '#ff922b', '#3bc9db', '#f783ac', '#a9e34b', '#9775fa', '#ffc078', '#63e6be'];

export function analizza(testo, modo) {
  if (modo === 'multi') return { modo, colori: multiColors(testo, COLORI_RIME.length) };
  if (modo === 'rime' || modo === 'assonanze') {
    const a = analyzeRhymes(testo, modo, COLORI_RIME.length);
    return { modo, colori: a.colors, esatte: a.exact, chiave: a.groupKey, stats: a.stats };
  }
  return { modo: 'no' };
}

const Riga = memo(function Riga({ riga, analisi, sillabe }) {
  const sezione = etichettaSezione(riga);
  if (sezione) return <div className="ed-riga ed-sezione">{riga}</div>;
  const n = sillabe && riga.trim() ? countLineSyllables(riga) : null;
  let contenuto;
  if (!riga) contenuto = '​';
  else if (analisi.modo === 'no') contenuto = riga;
  else if (analisi.modo === 'multi') {
    const parti = tokenizeLine(riga);
    const col = Array(parti.length).fill(undefined);
    multiKeys(parti).forEach((m, i) => {
      const c = m.mkey ? analisi.colori.get(m.mkey) : undefined;
      if (c === undefined) return;
      for (let j = m.from; j <= i; j++) if (/[a-zàèéìòù]/i.test(parti[j].text)) col[j] = c;
    });
    contenuto = parti.map((p, i) =>
      col[i] === undefined ? (
        p.text
      ) : (
        <span key={i} className="rima" style={{ '--rc': COLORI_RIME[col[i]] }}>
          {p.text}
        </span>
      ),
    );
  } else {
    contenuto = tokenizeLine(riga).map((p, i) => {
      const g = analisi.chiave(p);
      const c = g != null ? analisi.colori.get(g) : undefined;
      if (c === undefined) return p.text;
      // Rima perfetta = colore pieno; solo assonanza = sottolineatura tratteggiata.
      return (
        <span key={i} className={analisi.esatte.has(p.key) ? 'rima' : 'rima ass'} style={{ '--rc': COLORI_RIME[c] }}>
          {p.text}
        </span>
      );
    });
  }
  return (
    <div className="ed-riga">
      {contenuto}
      {n !== null && <span className="ed-sillabe">{n}</span>}
    </div>
  );
});

const EditorTesto = forwardRef(function EditorTesto({ testo, onChange, onBlur, onFocus, onSelect, modo, sillabe }, ref) {
  const analisi = useMemo(() => analizza(testo, modo), [testo, modo]);
  const righe = testo.split('\n');
  return (
    <div className={`ed${sillabe ? ' con-sillabe' : ''}`}>
      <div className="ed-sotto" aria-hidden="true">
        {righe.map((r, i) => (
          <Riga key={i} riga={r} analisi={analisi} sillabe={sillabe} />
        ))}
      </div>
      <textarea
        ref={ref}
        className="ed-campo"
        value={testo}
        onChange={onChange}
        onBlur={onBlur}
        onFocus={onFocus}
        onSelect={onSelect}
        placeholder={'Scrivi la prima quartina.\nUna riga vuota inizia un nuovo blocco.\nScrivi "Ritornello" su una riga da sola per segnare la sezione.'}
        autoCapitalize="sentences"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );
});

export default EditorTesto;
