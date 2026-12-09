// Messaggio breve in basso che sparisce da solo.
import { useCallback, useRef, useState } from 'react';

export function useAvviso(ms = 2800) {
  const [testo, setTesto] = useState('');
  const timer = useRef(null);
  const mostra = useCallback(
    (t) => {
      clearTimeout(timer.current);
      setTesto(t);
      timer.current = setTimeout(() => setTesto(''), ms);
    },
    [ms],
  );
  const nodo = testo ? (
    <div className="avviso" role="status">
      {testo}
    </div>
  ) : null;
  return [nodo, mostra];
}
