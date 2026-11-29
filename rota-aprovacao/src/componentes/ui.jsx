import { useEffect } from "react";
import { ArrowLeft, ArrowUpRight, X } from "lucide-react";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";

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

/** Cabeçalho de página: sobrelinha, título grande e subtítulo em itálico. */
export function Topo({ sobre, titulo, sub, voltar, acao }) {
  return (
    <header className="topo-pagina">
      {voltar && (
        <button className="btn-redondo" onClick={() => (voltar === true ? history.back() : ir(voltar))} aria-label="Voltar">
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
      )}
      <div className="topo-pagina-textos">
        {sobre && <p className="sobrelinha">{sobre}</p>}
        <h1 className="titulo-pagina">{titulo}</h1>
        {sub && <p className="subtitulo">{sub}</p>}
      </div>
      {acao}
    </header>
  );
}

export function Secao({ titulo, sobre, children, extra, className = "" }) {
  return (
    <section className={`secao ${className}`}>
      {(titulo || extra) && (
        <div className="secao-cab">
          <div>
            {sobre && <p className="sobrelinha">{sobre}</p>}
            {titulo && <h2 className="titulo-secao">{titulo}</h2>}
          </div>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

/** Aba colorida da matéria, como as abas laterais de um Vade Mecum. */
export function Aba({ d, grande = false }) {
  const disc = getDisciplina(d);
  if (!disc) return null;
  return (
    <span className={`aba ${grande ? "aba-grande" : ""}`} style={{ "--h": disc.matiz }} title={disc.nome} aria-hidden="true">
      {disc.sigla}
    </span>
  );
}

/** Selo da banca: nome e formato da prova. */
export function Selo({ id, compacto = false }) {
  const b = getBanca(id);
  return (
    <span className={`selo ${b.formato === "ce" ? "selo-ce" : "selo-me"}`} title={b.resumo}>
      <strong>{b.nome}</strong>
      {!compacto && <span>{b.formato === "ce" ? "Certo / Errado" : `${b.alternativas} alternativas`}</span>}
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

/** Anel de progresso em SVG. */
export function Anel({ valor, tamanho = 112, espessura = 9, children, rotulo }) {
  const r = (tamanho - espessura) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, valor || 0));
  return (
    <div className="anel" style={{ width: tamanho, height: tamanho }} role="img" aria-label={rotulo}>
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`}>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke="var(--anel-trilha)" strokeWidth={espessura} />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          stroke="var(--esmeralda)"
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
        />
      </svg>
      <div className="anel-centro">{children}</div>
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

export function Vazio({ Icone, titulo, texto, children }) {
  return (
    <div className="vazio">
      {Icone && (
        <div className="vazio-ic" aria-hidden="true">
          <Icone size={28} strokeWidth={1.6} />
        </div>
      )}
      <h2 className="titulo-secao">{titulo}</h2>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

/** Folha (bottom sheet no celular, janela no computador). */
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
    <div className="folha-fundo" onClick={onFechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="folha-alca" aria-hidden="true" />
        <div className="folha-cab">
          <h3>{titulo}</h3>
          <button className="btn-redondo pequeno" onClick={onFechar} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Linha de link externo com seta. */
export function LinhaExterna({ href, titulo, desc, Icone }) {
  return (
    <Externo href={href} className="linha">
      {Icone && (
        <span className="linha-ic" aria-hidden="true">
          <Icone size={18} strokeWidth={1.8} />
        </span>
      )}
      <span className="linha-txt">
        <strong>{titulo}</strong>
        {desc && <small>{desc}</small>}
      </span>
      <ArrowUpRight size={16} className="linha-seta" aria-hidden="true" />
    </Externo>
  );
}

export function pct(v) {
  return v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;
}

export function corAcerto(v) {
  if (v === null || v === undefined) return "var(--tinta-3)";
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

export function dataExtenso(d = new Date()) {
  try {
    return d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  } catch {
    return "";
  }
}

export function formatarDuracao(seg) {
  if (seg < 60) return `${seg}s`;
  const m = Math.round(seg / 60);
  if (m >= 60) return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
  return `${m} min`;
}
