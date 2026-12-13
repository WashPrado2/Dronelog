import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErroGeral from './components/ErroGeral.jsx';
import { pedirArmazenamentoPersistente } from './lib/store.js';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import './styles.css';

// funciona sem internet e se atualiza sozinho
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
pedirArmazenamentoPersistente();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErroGeral><App /></ErroGeral>
  </React.StrictMode>,
);
