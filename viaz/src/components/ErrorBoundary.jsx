import { Component } from 'react';
import { logDiag, buildReport, whatsappLink } from '../services/diag.js';
import { getConfig } from '../config.js';
import { load } from '../lib/storage.js';
import { clearTrip } from '../services/offline.js';
import { openExternal } from '../lib/native.js';

// Se alguma tela quebrar, mostra isto no lugar da tela branca: recarregar e mandar o relato.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    const where = (info?.componentStack || '').trim().split('\n')[0]?.trim() || '';
    logDiag('erro', `travou: ${error?.message || error} ${where}`);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const report = () => {
      const text = buildReport({ kind: 'Travamento', text: `O app travou: ${this.state.error?.message || ''}`, settings: load('settings', {}) });
      openExternal(whatsappLink(text, getConfig().feedbackPhone));
    };
    const freshStart = async () => {
      try { await clearTrip(); } catch { /* nada */ }
      location.reload();
    };
    return (
      <div className="crash">
        <img src="/logo-mark.png" width="72" height="72" alt="" className="logo-mark" />
        <h2>Ops! O VIAZ travou.</h2>
        <p>O erro ficou registrado. Toque em <b>Recarregar</b> para voltar de onde parou.</p>
        <button className="btn primary" onClick={() => location.reload()}>Recarregar</button>
        <button className="btn ghost" onClick={report}>Contar o que aconteceu (WhatsApp)</button>
        <button className="btn link" onClick={freshStart}>Travou de novo? Recarregar sem a viagem em andamento</button>
      </div>
    );
  }
}
