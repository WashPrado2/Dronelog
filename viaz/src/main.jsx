import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import LiveViewer from './components/LiveViewer.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { installDiagnostics } from './services/diag.js';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import './styles.css';

installDiagnostics();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {new URLSearchParams(location.search).get('acompanhar') ? <LiveViewer code={new URLSearchParams(location.search).get('acompanhar')} /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>,
);
