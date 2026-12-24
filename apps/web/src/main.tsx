import '@fontsource-variable/figtree';
import './theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, HAS_SERVER } from './App';
import { prepareOffline } from './install';

const root = document.getElementById('root');
if (!root) throw new Error('Brak elementu #root');

if (import.meta.env.PROD && HAS_SERVER) prepareOffline();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
