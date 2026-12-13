// Peças de tela usadas em todo o app: ícones, campos, botões, folhas e avisos.
import React, { useEffect, useRef, useState } from 'react';

const P = {
  hoje: <><circle cx="9" cy="8" r="3.2" /><path d="M9 1.8v1.4M3.6 3.6l1 1M1.8 8h1.4M14.4 3.6l-1 1" /><path d="M7.5 20h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7.5 20z" /></>,
  areas: <><path d="M3 6.5 8 4l8 3 5-2.5v13L16 20l-8-3-5 2.5z" /><path d="M8 4v13M16 7v13" /></>,
  calda: <><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" /><path d="M9 14.5a3 3 0 0 0 3 3" /></>,
  caderno: <><path d="M5 3.5h11.5A2.5 2.5 0 0 1 19 6v14.5H7.5A2.5 2.5 0 0 1 5 18z" /><path d="M5 18a2.5 2.5 0 0 1 2.5-2.5H19M9 8h6M9 11.5h4" /></>,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  voltar: <path d="M15 5l-7 7 7 7" />,
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  lixo: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  lapis: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  gps: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  compartilhar: <><circle cx="6" cy="12" r="2.5" /><circle cx="17" cy="6" r="2.5" /><circle cx="17" cy="18" r="2.5" /><path d="m8.2 10.8 6.6-3.6M8.2 13.2l6.6 3.6" /></>,
  imprimir: <><path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3" /><path d="M7 14h10v7H7z" /></>,
  baixar: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
  importar: <><path d="M12 15V3M7 8l5-5 5 5M4 20h16" /></>,
  seta: <path d="M12 3l5 9h-3.5v9h-3v-9H7z" fill="currentColor" stroke="none" />,
  atualizar: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  ok: <path d="M5 12.5l4.5 4.5L19 7" />,
  alerta: <><path d="M12 3 2 20h20z" /><path d="M12 10v4.5M12 17.5v.01" /></>,
  drone: <><circle cx="5" cy="5" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="5" cy="19" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" /><rect x="9.5" y="9.5" width="5" height="5" rx="1.2" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  busca: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  desfazer: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  ponto: <><circle cx="12" cy="10" r="3" /><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /></>,
  relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  chuva: <><path d="M7 15h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.8 8.4 3.3 3.3 0 0 0 7 15z" /><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" /></>,
  termometro: <><path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z" /><path d="M12 11v6" /></>,
  umidade: <><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" /></>,
  lua: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
};

export function Icone({ nome, tam = 22, className = '', style }) {
  return (
    <svg className={`ic ${className}`} width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      {P[nome]}
    </svg>
  );
}

/** Seta do vento: aponta para onde o vento vai (vem de `graus`). */
export const SetaVento = ({ graus, tam = 18 }) => (
  graus == null ? null : <Icone nome="seta" tam={tam} style={{ transform: `rotate(${graus + 180}deg)` }} className="seta-vento" />
);

/** Campo com nome em cima. `grupo` para botões (um <label> em volta faria o toque no nome apertar o 1º botão). */
export function Campo({ rotulo, dica, children, className = '', grupo = false }) {
  const Tag = grupo ? 'div' : 'label';
  return (
    <Tag className={`campo ${className}`} role={grupo ? 'group' : undefined} aria-label={grupo ? rotulo : undefined}>
      <span className="campo-rot">{rotulo}</span>
      {children}
      {dica && <span className="campo-dica">{dica}</span>}
    </Tag>
  );
}

/** Campo de número que aceita vírgula (guarda o texto como a pessoa digitou). */
export function Numero({ valor, mudar, sufixo, placeholder, ...resto }) {
  return (
    <span className="numero">
      <input type="text" inputMode="decimal" value={valor ?? ''} placeholder={placeholder}
        onChange={(e) => mudar(e.target.value.replace(/[^\d.,-]/g, ''))} {...resto} />
      {sufixo && <span className="sufixo">{sufixo}</span>}
    </span>
  );
}

export function Texto({ valor, mudar, ...resto }) {
  return <input type="text" value={valor ?? ''} onChange={(e) => mudar(e.target.value)} {...resto} />;
}

export function Escolha({ valor, mudar, opcoes, ...resto }) {
  return (
    <select value={valor ?? ''} onChange={(e) => mudar(e.target.value)} {...resto}>
      {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
    </select>
  );
}

export function Chips({ valor, mudar, opcoes }) {
  return (
    <div className="chips" role="radiogroup">
      {opcoes.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={valor === o.valor} className={valor === o.valor ? 'chip on' : 'chip'} onClick={() => mudar(o.valor)}>
          {o.nome}
        </button>
      ))}
    </div>
  );
}

export function Botao({ icone, children, tipo = 'sec', className = '', ...resto }) {
  return (
    <button type="button" className={`btn ${tipo} ${className}`} {...resto}>
      {icone && <Icone nome={icone} tam={20} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export const Cartao = ({ children, className = '', ...resto }) => <section className={`cartao ${className}`} {...resto}>{children}</section>;

/** Tela que abre por cima (cadastro, registro, relatório). */
export function TelaCheia({ titulo, voltar, acoes, rodape, children }) {
  return (
    <div className="tela-cheia" role="dialog" aria-label={titulo}>
      <header className="tc-topo">
        <button type="button" className="icone-btn" onClick={voltar} aria-label="Voltar"><Icone nome="voltar" tam={24} /></button>
        <h2>{titulo}</h2>
        <div className="tc-acoes">{acoes}</div>
      </header>
      <div className="tc-corpo">{children}</div>
      {rodape && <footer className="tc-rodape">{rodape}</footer>}
    </div>
  );
}

/** Folha que sobe de baixo (detalhes, confirmações). */
export function Folha({ aberta, fechar, titulo, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!aberta) return undefined;
    const esc = (e) => { if (e.key === 'Escape') fechar(); };
    window.addEventListener('keydown', esc);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', esc);
  }, [aberta, fechar]);
  if (!aberta) return null;
  return (
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha" role="dialog" aria-label={titulo} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="folha-topo">
          <h3>{titulo}</h3>
          <button type="button" className="icone-btn" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" /></button>
        </div>
        <div className="folha-corpo">{children}</div>
      </div>
    </div>
  );
}

/** Pergunta de confirmação (o navegador pode bloquear o confirm() nativo dentro do app instalado). */
export function useConfirmar() {
  const [pedido, setPedido] = useState(null);
  const confirmar = (texto, { sim = 'Sim', perigo = false } = {}) => new Promise((ok) => setPedido({ texto, sim, perigo, ok }));
  const responder = (v) => { pedido?.ok(v); setPedido(null); };
  const dialogo = (
    <Folha aberta={!!pedido} fechar={() => responder(false)} titulo="Confirmar">
      <p className="confirmar-texto">{pedido?.texto}</p>
      <div className="linha-btns">
        <Botao onClick={() => responder(false)}>Cancelar</Botao>
        <Botao tipo={pedido?.perigo ? 'perigo' : 'pri'} onClick={() => responder(true)}>{pedido?.sim}</Botao>
      </div>
    </Folha>
  );
  return [confirmar, dialogo];
}

export function Aviso({ tipo = 'info', children, icone }) {
  return (
    <div className={`aviso ${tipo}`}>
      <Icone nome={icone || (tipo === 'info' ? 'alerta' : 'alerta')} tam={20} />
      <div>{children}</div>
    </div>
  );
}

export function Vazio({ icone, titulo, children }) {
  return (
    <div className="vazio">
      <Icone nome={icone} tam={40} />
      <b>{titulo}</b>
      {children}
    </div>
  );
}
