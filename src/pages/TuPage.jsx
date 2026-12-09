// Il tuo profilo (dal logo AMS in Testi): nome d'artista, numeri, diario del mese e backup.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, conDb } from '../db/db.js';
import { preparaBackup, ripristinaBackup } from '../db/backupDb.js';
import { conteggi } from '../lib/testo.js';
import { salvaFile, scegliFile } from '../lib/file.js';
import { useAvviso } from '../components/Avviso.jsx';
import Icona from '../components/Icona.jsx';

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

export default function TuPage() {
  const navigate = useNavigate();
  const [avviso, mostra] = useAvviso();
  const nomeSalvato = useLiveQuery(() => db.meta.get('nome'), []);
  const giorni = useLiveQuery(() => db.meta.get('giorni'), []);
  const pezzi = useLiveQuery(() => db.pezzi.toArray(), []);
  const nBeat = useLiveQuery(() => db.beat.count(), []);
  const [nome, setNome] = useState('');
  const [backup, setBackup] = useState(null); // file pronto da condividere
  const [preparo, setPreparo] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (nomeSalvato) setNome(nomeSalvato.valore || '');
  }, [nomeSalvato]);

  const numeri = useMemo(() => {
    const p = pezzi || [];
    return {
      pezzi: p.length,
      finiti: p.filter((x) => x.finito).length,
      barre: p.reduce((n, x) => n + conteggi(x.testo).righe, 0),
    };
  }, [pezzi]);

  const oggi = new Date();
  const anno = oggi.getFullYear();
  const mese = oggi.getMonth();
  const nGiorni = new Date(anno, mese + 1, 0).getDate();
  const scritti = new Set(giorni?.valore || []);
  const chiave = (g) => `${anno}-${String(mese + 1).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
  const nScritti = [...Array(nGiorni)].filter((_, i) => scritti.has(chiave(i + 1))).length;
  const primoGiorno = (new Date(anno, mese, 1).getDay() + 6) % 7; // lunedì = 0

  function salvaNome() {
    conDb(() => db.meta.put({ chiave: 'nome', valore: nome.trim() }));
  }

  // Due passi: prima preparo il file (può volerci un attimo coi beat), poi lo condividi con un tocco.
  async function prepara(leggero) {
    setPreparo(true);
    try {
      setBackup({ dati: await preparaBackup({ leggero }), leggero });
    } catch {
      mostra(leggero ? 'Non riesco a preparare il backup.' : 'Il backup completo è troppo pesante: prova "Solo testi".');
    } finally {
      setPreparo(false);
    }
  }

  async function condividi() {
    const data = new Date().toISOString().slice(0, 10);
    const esito = await salvaFile(`amit-backup-${backup.leggero ? 'testi-' : ''}${data}.json`, backup.dati, 'application/json');
    if (esito === 'scaricato') mostra('Backup scaricato.');
    if (esito !== 'annullato') setBackup(null);
  }

  async function ripristina() {
    const testo = await scegliFile();
    if (!testo) return;
    try {
      const n = await ripristinaBackup(testo);
      mostra(n ? `Ripristinati ${n} elementi.` : 'Niente di nuovo: avevi già tutto.');
    } catch (e) {
      mostra(e.message || 'Ripristino non riuscito.');
    }
  }

  return (
    <div className="pagina pagina-tu">
      <header className="testa">
        <button className="tasto-testo" onClick={() => navigate('/')}>
          <Icona nome="indietro" size={20} /> Testi
        </button>
      </header>
      <h1 className="titolone">{nome.trim() || 'Il tuo profilo'}</h1>

      <label className="campo-nome">
        <span className="etichetta">Nome d'artista</span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} onBlur={salvaNome} placeholder="Come ti chiami sul palco" autoCorrect="off" spellCheck={false} />
      </label>

      <section className="numeri">
        <div>
          <span className="numero">{numeri.pezzi}</span>
          <span className="etichetta">Pezzi</span>
        </div>
        <div>
          <span className="numero">{numeri.finiti}</span>
          <span className="etichetta">Finiti</span>
        </div>
        <div>
          <span className="numero">{numeri.barre}</span>
          <span className="etichetta">Barre</span>
        </div>
        <div>
          <span className="numero">{nBeat ?? 0}</span>
          <span className="etichetta">Beat</span>
        </div>
      </section>

      <section className="diario">
        <div className="sezione-testa">
          <span className="etichetta">
            {MESI[mese]}: hai scritto {nScritti} {nScritti === 1 ? 'giorno' : 'giorni'}
          </span>
        </div>
        <div className="calendario">
          {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((g, i) => (
            <span key={i} className="cal-testa">
              {g}
            </span>
          ))}
          {[...Array(primoGiorno)].map((_, i) => (
            <span key={`v${i}`} />
          ))}
          {[...Array(nGiorni)].map((_, i) => (
            <span key={i} className={`cal-giorno${scritti.has(chiave(i + 1)) ? ' pieno' : ''}${i + 1 === oggi.getDate() ? ' oggi' : ''}`}>
              {i + 1}
            </span>
          ))}
        </div>
      </section>

      <section className="sicurezza">
        <div className="sezione-testa">
          <span className="etichetta">Backup</span>
        </div>
        <p className="nota">
          Tutto il laboratorio sta solo su questo telefono. Usa l'app dall'icona sulla schermata Home e salva un backup
          ogni tanto. Completo: testi, idee, vocali, beat e take dello Studio. Solo testi: un file piccolo, da fare spesso.
        </p>
        {backup ? (
          <button className="tasto-pieno largo" onClick={condividi}>
            Salva {backup.leggero ? 'i testi' : 'il backup'} su File
          </button>
        ) : (
          <div className="due-tasti">
            <button className="tasto-bordo" onClick={() => prepara(true)} disabled={preparo}>
              Solo testi
            </button>
            <button className="tasto-bordo" onClick={() => prepara(false)} disabled={preparo}>
              {preparo ? 'Preparo…' : 'Completo'}
            </button>
          </div>
        )}
        <button className="tasto-testo" onClick={ripristina}>
          Ripristina da un backup
        </button>
      </section>
      {avviso}
    </div>
  );
}
