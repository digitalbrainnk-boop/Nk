import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './interface/styles.css';
import './interface/cod.css';
import { App } from './App';
import { installerPaysage } from './interface/orientation';

installerPaysage();

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
