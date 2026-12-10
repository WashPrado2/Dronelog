import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import LiveViewer from './components/LiveViewer.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { installDiagnostics } from './services/diag.js';
import { isNative, installNativeLinks } from './lib/native.js';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import './styles.css';

installDiagnostics();
installNativeLinks();
// funciona offline e atualiza sozinho (só no site; o app Android já traz tudo dentro)
if (!isNative()) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
  // fase de testes: pega a versão nova sozinho (o iPhone às vezes segura a antiga)
  import('./services/update.js').then(({ installAutoUpdate }) => installAutoUpdate()).catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {new URLSearchParams(location.search).get('acompanhar') ? <LiveViewer code={new URLSearchParams(location.search).get('acompanhar')} /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>,
);
