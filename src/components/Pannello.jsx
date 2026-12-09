// Una stanza: si scorre in verticale per conto suo. Il titolo grande in Bebas, scorrendo,
// lascia il posto a una testata piccola in alto (come in Note).
// "fuori" sono le cose che restano ferme sopra la stanza (es. il tasto +) e scorrono via con lei.
import { useState } from 'react';

export default function Pannello({ titolo, sopra, destra, fuori, children, className = '' }) {
  const [piccola, setPiccola] = useState(false);
  return (
    <section className={`pannello ${className}`} aria-label={titolo}>
      <div className="pannello-scorre" onScroll={(e) => setPiccola(e.currentTarget.scrollTop > 56)}>
        <div className="pannello-corpo">
          <div className="testa">
            <div className="sopra">{sopra}</div>
            {destra}
          </div>
          <h1 className="titolone">{titolo}</h1>
          {children}
        </div>
      </div>
      <header className={`testa-piccola${piccola ? ' vista' : ''}`} aria-hidden="true">
        <span>{titolo}</span>
      </header>
      {fuori}
    </section>
  );
}

// Il logo AMS: tocca per aprire il tuo profilo (nome, numeri, backup).
export function Marchio({ onClick }) {
  return (
    <button className="marchio" onClick={onClick} aria-label="Il tuo profilo e il backup">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="30" height="30" />
    </button>
  );
}
