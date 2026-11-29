import { useEffect } from "react";
import { ArrowLeft, ArrowUpRight, X } from "lucide-react";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, textoSobre } from "../data/disciplinas.js";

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

export function Externo({ href, children, className = "", ...resto }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} {...resto}>
      {children}
    </a>
  );
}

/** Seta de voltar no estilo de placa de sinalização. */
export function Voltar({ para = true, rotulo = "Voltar" }) {
  return (
    <button className="voltar" onClick={() => (para === true ? history.back() : ir(para))}>
      <ArrowLeft size={16} strokeWidth={2.4} aria-hidden="true" />
      <span>{rotulo}</span>
    </button>
  );
}

/** Cor e nome curto de uma linha (matéria). */
export function corDaLinha(d) {
  const disc = getDisciplina(d);
  return disc ? { cor: disc.cor, texto: textoSobre(disc.cor) } : { cor: "#666", texto: "#fff" };
}

/** "Bullet" da linha: o símbolo colorido com a sigla da matéria. */
export function Bullet({ d, grande = false }) {
  const disc = getDisciplina(d);
  if (!disc) return null;
  return (
    <span
      className={`bullet ${grande ? "bullet-grande" : ""}`}
      style={{ background: disc.cor, color: textoSobre(disc.cor) }}
      title={`Linha ${disc.nome}`}
      aria-hidden="true"
    >
      {disc.sigla}
    </span>
  );
}

/** Operadora (banca) e o formato da prova. */
export function Operadora({ id, curto = false }) {
  const b = getBanca(id);
  return (
    <span className="operadora" title={b.resumo}>
      <span className="operadora-nome">{b.nome}</span>
      {!curto && <span className="operadora-formato">{b.formato === "ce" ? "Certo / Errado" : `${b.alternativas} alternativas`}</span>}
    </span>
  );
}

/** Letreiro de embarque: cada caractere numa placa, como os painéis de partida. */
export function Letreiro({ texto, pequeno = false, rotulo }) {
  return (
    <span className={`letreiro ${pequeno ? "letreiro-p" : ""}`} aria-label={rotulo || texto} role="img">
      {String(texto).split("").map((c, i) => (
        <span key={i} className={c === " " ? "flap vazio" : "flap"} aria-hidden="true">
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}

export function Barra({ valor, cor, rotulo }) {
  const p = Math.max(0, Math.min(100, Math.round((valor || 0) * 100)));
  return (
    <div className="barra" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={rotulo}>
      <div className="barra-fill" style={{ width: `${p}%`, ...(cor ? { background: cor } : {}) }} />
    </div>
  );
}

export function Segmentado({ opcoes, valor, onChange, rotulo }) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.id} role="radio" aria-checked={valor === o.id} className={valor === o.id ? "ativo" : ""} onClick={() => onChange(o.id)}>
          {o.nome}
        </button>
      ))}
    </div>
  );
}

export function Vazio({ titulo, texto, children }) {
  return (
    <div className="vazio">
      <svg className="vazio-mapa" viewBox="0 0 120 60" aria-hidden="true">
        <path d="M6 14 H70 Q84 14 92 30" style={{ stroke: "#D7263D" }} />
        <path d="M6 30 H92" style={{ stroke: "#1F6FD1" }} />
        <path d="M6 46 H70 Q84 46 92 30" style={{ stroke: "#1E8E4E" }} />
        <rect x="92" y="18" width="18" height="24" rx="9" className="vazio-terminal" />
      </svg>
      <h2 className="titulo-2">{titulo}</h2>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

/** Folha deslizante (no celular) ou janela (no computador). */
export function Modal({ aberto, onFechar, titulo, children }) {
  useEffect(() => {
    if (!aberto) return;
    const f = (e) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", f);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", f);
      document.body.style.overflow = antes;
    };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h3>{titulo}</h3>
          <button className="btn-x" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Placa de "saída": atalho externo em forma de bloco. */
export function Saida({ href, titulo, desc, Icone }) {
  return (
    <Externo href={href} className="saida">
      <span className="saida-topo">
        {Icone ? <Icone size={18} strokeWidth={2} aria-hidden="true" /> : <span />}
        <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <strong>{titulo}</strong>
      {desc && <small>{desc}</small>}
    </Externo>
  );
}

export function pct(v) {
  return v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;
}

export function corAcerto(v) {
  if (v === null || v === undefined) return "var(--texto-3)";
  if (v >= 0.8) return "var(--certo)";
  if (v >= 0.6) return "var(--alerta)";
  return "var(--erro)";
}

export function formatarData(iso) {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return iso;
  }
}

export function dataCurta(iso) {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  } catch {
    return iso;
  }
}

export function formatarDuracao(seg) {
  if (seg < 60) return `${seg}s`;
  const m = Math.round(seg / 60);
  if (m >= 60) return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  return `${m} min`;
}
