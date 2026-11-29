import { useEffect } from "react";
import { getBanca } from "../data/bancas.js";

export function ir(caminho) {
  window.location.hash = caminho;
}

export function Link({ para, children, className = "", ...resto }) {
  return (
    <a href={`#${para}`} className={className} {...resto}>
      {children}
    </a>
  );
}

export function Externo({ href, children, className = "" }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function Cabecalho({ titulo, sub, voltar, acao }) {
  return (
    <div className="cab-tela">
      {voltar && (
        <button className="btn-voltar" onClick={() => (voltar === true ? history.back() : ir(voltar))} aria-label="Voltar">
          ←
        </button>
      )}
      <div className="cab-textos">
        <h1>{titulo}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {acao}
    </div>
  );
}

export function Secao({ titulo, icone, children, extra }) {
  return (
    <section className="secao">
      {titulo && (
        <div className="secao-cab">
          <h2>
            {icone && <span className="secao-ic" aria-hidden="true">{icone}</span>}
            {titulo}
          </h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function Barra({ valor, cor, rotulo }) {
  const pct = Math.max(0, Math.min(100, Math.round((valor || 0) * 100)));
  return (
    <div className="barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={rotulo}>
      <div className="barra-fill" style={{ width: `${pct}%`, ...(cor ? { background: cor } : {}) }} />
    </div>
  );
}

export function ChipBanca({ id }) {
  const b = getBanca(id);
  return (
    <span className={`chip chip-banca ${b.formato === "ce" ? "chip-ce" : "chip-me"}`} title={b.resumo}>
      {b.nome} · {b.formato === "ce" ? "Certo/Errado" : `${b.alternativas} alternativas`}
    </span>
  );
}

export function Segmentado({ opcoes, valor, onChange, rotulo }) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={valor === o.id}
          className={valor === o.id ? "ativo" : ""}
          onClick={() => onChange(o.id)}
        >
          {o.nome}
        </button>
      ))}
    </div>
  );
}

export function Vazio({ icone = "📭", titulo, texto, children }) {
  return (
    <div className="vazio">
      <div className="vazio-ic" aria-hidden="true">{icone}</div>
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

export function Modal({ aberto, onFechar, titulo, children }) {
  useEffect(() => {
    if (!aberto) return;
    const f = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h3>{titulo}</h3>
          <button className="btn-icone" onClick={onFechar} aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function pct(v) {
  return v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;
}

export function corAcerto(v) {
  if (v === null || v === undefined) return "var(--text-3)";
  if (v >= 0.8) return "var(--ok)";
  if (v >= 0.6) return "var(--warn)";
  return "var(--err)";
}

export function formatarData(iso) {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return iso;
  }
}

export function formatarDuracao(seg) {
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  if (m >= 60) return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  return `${m}min${String(s).padStart(2, "0")}s`;
}
