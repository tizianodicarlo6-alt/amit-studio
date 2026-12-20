import { StrictMode, Component } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Stanze from './components/Stanze.jsx';
import PezzoPage from './pages/PezzoPage.jsx';
import TuPage from './pages/TuPage.jsx';
import ProgettoPage from './pages/ProgettoPage.jsx';
import BozzaPage from './beat/BozzaPage.jsx';
import '@fontsource/bebas-neue/400.css';
import './styles.css';
import './studio/studio.css';

// Chiede al browser di non cancellare i dati per liberare spazio (su iPhone Safari può farlo dopo giorni di non uso).
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

// Se una pagina va in errore, invece dello schermo nero si vede il messaggio (vedi index.html).
class Protezione extends Component {
  constructor(props) {
    super(props);
    this.state = { errore: false };
  }
  static getDerivedStateFromError() {
    return { errore: true };
  }
  componentDidCatch(e) {
    window.__mostraErrore?.(
      `${e?.name || 'Errore'}: ${e?.message || e} ${(e?.stack || '').split('\n').slice(0, 2).join(' ')}`,
    );
  }
  render() {
    return this.state.errore ? null : this.props.children;
  }
}

// Tre stanze una accanto all'altra (Beat · Testi · Studio); dentro un testo si lavora a schermo pieno.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Protezione>
      <HashRouter>
        <Routes>
          <Route path="/pezzo/:id" element={<PezzoPage />} />
          <Route path="/tu" element={<TuPage />} />
          <Route path="/progetto/:id" element={<ProgettoPage />} />
          <Route path="/bozza/:id" element={<BozzaPage />} />
          <Route path="/*" element={<Stanze />} />
        </Routes>
      </HashRouter>
    </Protezione>
  </StrictMode>,
);
