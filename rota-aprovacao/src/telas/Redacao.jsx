import { useEffect, useMemo, useState } from "react";
import { ChevronDown, FileCheck2, PenLine, Sparkles, Trash2 } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { TEMAS, temasPorArea } from "../data/temas.js";
import { getBanca } from "../data/bancas.js";
import { CRITERIOS, LIMITES, NOTAS_BANCA, contarTexto } from "../lib/redacao.js";
import { corrigirRedacao } from "../lib/api.js";
import { Operadora, Voltar, formatarData } from "../componentes/ui.jsx";

const CHAVE_RASCUNHO = "ra_redacao_rascunho";
const MAX_HISTORICO = 20;

/** Lista para quem ainda não tem a correção por IA configurada. */
const CHECKLIST = [
  "Respondi exatamente ao que o tema pede, sem fugir para outro assunto.",
  "A introdução apresenta o tema e deixa clara a minha opinião (tese).",
  "Cada parágrafo de desenvolvimento tem uma ideia principal com argumento e exemplo.",
  "A conclusão retoma a tese e propõe um caminho ou solução.",
  "Usei conectivos variados (além disso, entretanto, portanto) para ligar as ideias.",
  "Revisei crase, concordância, regência e pontuação.",
  "Não usei gírias, abreviações ou primeira pessoa em excesso.",
  "O texto ficou entre 20 e 30 linhas.",
];

function lerRascunho() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_RASCUNHO)) || null;
  } catch {
    return null;
  }
}

function Nota({ correcao, criterios }) {
  return (
    <div className="redacao-nota">
      <div className="redacao-nota-total">
        <span className="partida-rot">Nota estimada</span>
        <strong>{correcao.nota}<small>/100</small></strong>
        {correcao.adequacao && <span className="texto-2 pequeno">{correcao.adequacao}</span>}
      </div>
      <ul className="criterios">
        {(correcao.criterios || criterios).map((c) => (
          <li key={c.nome}>
            <div className="criterio-cab">
              <span>{c.nome}</span>
              <strong>{c.nota ?? "—"}<small>/{c.maximo}</small></strong>
            </div>
            <span className="criterio-barra"><i style={{ width: `${c.maximo ? ((c.nota || 0) / c.maximo) * 100 : 0}%` }} /></span>
            {c.comentario && <p className="texto-2 pequeno">{c.comentario}</p>}
          </li>
        ))}
      </ul>
      {correcao.fortes?.length > 0 && (
        <div className="redacao-lista">
          <p className="rotulo">Pontos fortes</p>
          <ul>{correcao.fortes.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      {correcao.melhorias?.length > 0 && (
        <div className="redacao-lista">
          <p className="rotulo">Para melhorar</p>
          <ul>{correcao.melhorias.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      {correcao.correcoes?.length > 0 && (
        <div className="redacao-lista">
          <p className="rotulo">Correções no texto</p>
          <ul className="correcoes-texto">
            {correcao.correcoes.map((c, i) => (
              <li key={i}>
                <del>{c.trecho}</del> <span aria-hidden="true">→</span> <ins>{c.sugestao}</ins>
                {c.motivo && <small>{c.motivo}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {correcao.reescrito && (
        <details className="redacao-reescrito">
          <summary>Ver um parágrafo reescrito como exemplo <ChevronDown size={14} aria-hidden="true" /></summary>
          <p>{correcao.reescrito}</p>
        </details>
      )}
      <p className="texto-3 pequeno">Correção feita por IA com os critérios do app inspirados na banca. É uma estimativa para orientar o estudo, não a nota oficial.</p>
    </div>
  );
}

function Autoavaliacao({ marcados, setMarcados }) {
  const feitos = CHECKLIST.filter((_, i) => marcados[i]).length;
  return (
    <div className="autoavaliacao">
      <p className="rotulo">Autoavaliação · {feitos}/{CHECKLIST.length}</p>
      <ul className="checklist">
        {CHECKLIST.map((item, i) => (
          <li key={i}>
            <label className={marcados[i] ? "on" : ""}>
              <input type="checkbox" checked={!!marcados[i]} onChange={() => setMarcados((m) => ({ ...m, [i]: !m[i] }))} />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Redacao() {
  const { ativo, servidor, ajustes, redacoes, setRedacoes, avisar, confirmar } = useStore();
  const bancaId = ativo?.banca || "cebraspe";
  const banca = getBanca(bancaId);
  const criterios = CRITERIOS[bancaId] || CRITERIOS.outra_me;
  // temas da área do concurso primeiro
  const temas = useMemo(() => temasPorArea(ativo?.area || "Geral"), [ativo?.area]);

  const inicial = lerRascunho();
  const [temaId, setTemaId] = useState(inicial?.temaId || temas[0]?.id || "livre");
  const [livre, setLivre] = useState(inicial?.livre || "");
  const [texto, setTexto] = useState(inicial?.texto || "");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [marcados, setMarcados] = useState({});
  const [verTemas, setVerTemas] = useState(false);

  const tema = temaId === "livre" ? { id: "livre", titulo: livre.trim(), motivador: "" } : TEMAS.find((t) => t.id === temaId) || temas[0];
  const conta = contarTexto(texto);
  const curto = conta.palavras < LIMITES.minPalavras;

  // rascunho salvo no aparelho enquanto digita
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ temaId, livre, texto }));
      } catch {
        /* sem armazenamento */
      }
    }, 400);
    return () => clearTimeout(id);
  }, [temaId, livre, texto]);

  const guardar = (correcao) => {
    const item = {
      id: `red-${Date.now().toString(36)}`,
      data: new Date().toISOString(),
      banca: bancaId,
      tema: tema.titulo,
      palavras: conta.palavras,
      texto,
      correcao,
    };
    setRedacoes((l) => [item, ...l].slice(0, MAX_HISTORICO));
    return item;
  };

  const corrigir = async () => {
    if (!tema.titulo) return avisar("Escreva o tema da redação.", "erro");
    if (curto) return avisar(`Escreva pelo menos ${LIMITES.minPalavras} palavras para corrigir.`, "erro");
    setEnviando(true);
    try {
      const correcao = await corrigirRedacao({ banca: bancaId, tema: tema.titulo, motivador: tema.motivador, texto, concurso: ativo?.nome || "" }, ajustes.senha);
      setResultado(guardar(correcao));
      avisar("Redação corrigida");
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setEnviando(false);
    }
  };

  const salvarSemIA = () => {
    if (curto) return avisar(`Escreva pelo menos ${LIMITES.minPalavras} palavras.`, "erro");
    const feitos = CHECKLIST.filter((_, i) => marcados[i]).length;
    guardar({ nota: null, autoavaliacao: `${feitos}/${CHECKLIST.length}` });
    avisar("Redação guardada no histórico");
  };

  const novaRedacao = async () => {
    if (texto.trim() && !(await confirmar({ titulo: "Começar outra redação?", texto: "O texto atual sai da tela (as versões corrigidas continuam no histórico).", botao: "Começar outra" }))) return;
    setTexto("");
    setResultado(null);
    setMarcados({});
  };

  const apagar = async (id) => {
    if (!(await confirmar({ titulo: "Apagar esta redação?", botao: "Apagar", perigo: true }))) return;
    setRedacoes((l) => l.filter((r) => r.id !== id));
    if (resultado?.id === id) setResultado(null);
  };

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Discursiva</p>
        <h1 className="titulo-1">Redação</h1>
        <p className="lead">Escreva no formato da sua banca e receba nota por critério, correções e sugestões.</p>
      </header>

      <section className="folha-criterios">
        <div className="folha-criterios-cab">
          <Operadora id={bancaId} curto />
          <span className="texto-2 pequeno">Critérios usados na correção</span>
        </div>
        <ul>
          {criterios.map((c) => <li key={c.nome}><span>{c.nome}</span><strong>{c.maximo} pts</strong></li>)}
        </ul>
        {NOTAS_BANCA[bancaId] && <p className="texto-2 pequeno">{NOTAS_BANCA[bancaId]}</p>}
      </section>

      <section className="bloco">
        <div className="bloco-cab">
          <div>
            <p className="rotulo">Proposta</p>
            <h2 className="titulo-2">{tema.titulo || "Tema livre"}</h2>
          </div>
          <button className="link botao-limpo" onClick={() => setVerTemas((v) => !v)} aria-expanded={verTemas}>{verTemas ? "Fechar" : "Trocar tema"}</button>
        </div>
        {verTemas && (
          <ul className="temas">
            {temas.map((t) => (
              <li key={t.id}>
                <button className={`tema ${temaId === t.id ? "on" : ""}`} onClick={() => { setTemaId(t.id); setVerTemas(false); }}>
                  <small>{t.area}</small>
                  <span>{t.titulo}</span>
                </button>
              </li>
            ))}
            <li>
              <button className={`tema ${temaId === "livre" ? "on" : ""}`} onClick={() => setTemaId("livre")}>
                <small>Seu tema</small>
                <span>Usar o tema de uma prova anterior ou do edital</span>
              </button>
            </li>
          </ul>
        )}
        {temaId === "livre" && (
          <label className="campo-rotulo">
            Tema
            <input id="tema-livre" className="campo" value={livre} onChange={(e) => setLivre(e.target.value)} maxLength={300} placeholder="Cole aqui o tema da prova" />
          </label>
        )}
        {tema.motivador && <blockquote className="motivador">{tema.motivador}</blockquote>}
      </section>

      <section className="folha-redacao">
        <label htmlFor="texto-redacao" className="rotulo">Seu texto</label>
        <textarea
          id="texto-redacao"
          className="pauta"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={LIMITES.maxCaracteres}
          placeholder="Comece pela introdução: apresente o tema e a sua tese…"
          spellCheck
        />
        <div className="contador" aria-live="polite">
          <span><strong>{conta.palavras}</strong> {conta.palavras === 1 ? "palavra" : "palavras"}</span>
          <span><strong>{conta.paragrafos}</strong> {conta.paragrafos === 1 ? "parágrafo" : "parágrafos"}</span>
          <span className={conta.linhas > 30 ? "excede" : ""}>≈<strong>{conta.linhas}</strong> linhas</span>
        </div>
        {curto && conta.palavras > 0 && <p className="texto-3 pequeno">Mínimo de {LIMITES.minPalavras} palavras para corrigir (faltam {LIMITES.minPalavras - conta.palavras}).</p>}
      </section>

      {servidor.ia ? (
        <div className="acoes">
          <button className="btn btn-pri" onClick={corrigir} disabled={enviando || curto}>
            <Sparkles size={18} aria-hidden="true" /> {enviando ? "Corrigindo… (até 1 min)" : `Corrigir no critério da ${banca.nome}`}
          </button>
          <button className="btn btn-sec" onClick={novaRedacao}><PenLine size={18} aria-hidden="true" /> Nova redação</button>
        </div>
      ) : (
        <>
          <p className="aviso">A correção automática por IA aparece aqui quando o app está publicado na Vercel com a chave da IA (veja o README). Enquanto isso, use a autoavaliação.</p>
          <Autoavaliacao marcados={marcados} setMarcados={setMarcados} />
          <div className="acoes">
            <button className="btn btn-pri" onClick={salvarSemIA} disabled={curto}><FileCheck2 size={18} aria-hidden="true" /> Guardar no histórico</button>
            <button className="btn btn-sec" onClick={novaRedacao}><PenLine size={18} aria-hidden="true" /> Nova redação</button>
          </div>
        </>
      )}

      {resultado?.correcao?.nota != null && (
        <section className="bloco">
          <p className="rotulo">Correção</p>
          <h2 className="titulo-2">{resultado.tema}</h2>
          <Nota correcao={resultado.correcao} criterios={criterios} />
        </section>
      )}

      {redacoes.length > 0 && (
        <section className="bloco">
          <p className="rotulo">Histórico</p>
          <h2 className="titulo-2">Suas redações</h2>
          <ul className="historico-redacoes">
            {redacoes.map((r) => (
              <li key={r.id}>
                <button className="hist-red" onClick={() => { setResultado(r); setTexto(r.texto); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  <span className="hist-red-nota">{r.correcao?.nota ?? r.correcao?.autoavaliacao ?? "—"}</span>
                  <span className="hist-red-txt">
                    <strong>{r.tema || "Tema livre"}</strong>
                    <small>{formatarData(r.data)} · {getBanca(r.banca).nome} · {r.palavras} palavras</small>
                  </span>
                </button>
                <button className="icone-btn" onClick={() => apagar(r.id)} aria-label="Apagar redação"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
