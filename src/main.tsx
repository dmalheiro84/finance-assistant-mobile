import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Só o subconjunto "latin" (cobre os diacríticos do PT-PT: á ã â ç é
// ê í ó ô õ ú ü) — evita carregar cirílico/grego/latin-ext sem uso,
// que infla o precache do PWA sem necessidade.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
