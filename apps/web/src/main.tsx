import './theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { prepareOffline } from './install';
import { HAS_SERVER } from './server';
import { startLook } from './ui/look';

const root = document.getElementById('root');
if (!root) throw new Error('Brak elementu #root');

if (import.meta.env.PROD && HAS_SERVER) prepareOffline();

startLook();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
