// Se alguma tela quebrar, mostra um aviso com "Recarregar" em vez da tela branca. Os dados continuam guardados.
import React from 'react';

export default class ErroGeral extends React.Component {
  constructor(props) { super(props); this.state = { erro: null }; }
  static getDerivedStateFromError(erro) { return { erro }; }
  componentDidCatch(erro, info) { console.error('DroneLog travou:', erro, info?.componentStack); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="erro-geral" role="alert">
        <h2>Ops! O DroneLog travou</h2>
        <p>Seus talhões e registros continuam guardados neste celular.</p>
        <p className="muted small">{String(this.state.erro?.message || this.state.erro)}</p>
        <button type="button" className="btn pri" onClick={() => window.location.reload()}>Recarregar</button>
      </div>
    );
  }
}
