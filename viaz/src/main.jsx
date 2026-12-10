import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import LiveViewer from './components/LiveViewer.jsx';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {new URLSearchParams(location.search).get('acompanhar') ? <LiveViewer code={new URLSearchParams(location.search).get('acompanhar')} /> : <App />}
  </React.StrictMode>,
);
