import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route } from 'react-router-dom';
import ListaPage from './pages/ListaPage.jsx';
import NotaPage from './pages/NotaPage.jsx';
import './styles.css';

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
