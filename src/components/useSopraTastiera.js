// Di quanto alzare una barra fissata in basso perché stia sopra la tastiera dell'iPhone.
// Su iPhone la tastiera non rimpicciolisce la pagina: rimpicciolisce solo la parte visibile (visualViewport).
import { useEffect, useState } from 'react';

export function useSopraTastiera() {
  const [alza, setAlza] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    let giro = 0;
    const misura = () => {
      cancelAnimationFrame(giro);
      giro = requestAnimationFrame(() => {
        const coperto = window.innerHeight - vv.height - vv.offsetTop;
        setAlza(coperto > 40 ? Math.round(coperto) : 0);
      });
    };
    vv.addEventListener('resize', misura);
    vv.addEventListener('scroll', misura);
    misura();
    return () => {
      cancelAnimationFrame(giro);
      vv.removeEventListener('resize', misura);
      vv.removeEventListener('scroll', misura);
    };
  }, []);
  return alza;
}
