import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route } from 'react-router-dom';
import ListaPage from './pages/ListaPage.jsx';
import NotaPage from './pages/NotaPage.jsx';
import '@fontsource/anton/400.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';

// Chiede al browser di non cancellare i testi per liberare spazio (su iPhone Safari può farlo dopo giorni di non uso).
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/" element={<ListaPage />} />
        <Route path="/finiti" element={<ListaPage finiti />} />
        <Route path="/nota/:id" element={<NotaPage />} />
        <Route path="*" element={<ListaPage />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
);
