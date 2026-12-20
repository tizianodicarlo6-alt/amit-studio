import { StrictMode } from 'react';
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

// Tre stanze una accanto all'altra (Beat · Testi · Studio); dentro un testo si lavora a schermo pieno.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/pezzo/:id" element={<PezzoPage />} />
        <Route path="/tu" element={<TuPage />} />
        <Route path="/progetto/:id" element={<ProgettoPage />} />
        <Route path="/bozza/:id" element={<BozzaPage />} />
        <Route path="/*" element={<Stanze />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
);
