import { useEffect, useMemo, useState } from "react";
import { Timer } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { CartaoSemanal } from "../componentes/Ranking.jsx";
import { distribuir, montarSimulado, serveParaFormato, taxaAcerto } from "../lib/simulado.js";
import { progressoTopico } from "../lib/plano.js";
import { gerarQuestoes } from "../lib/api.js";
import { MAX_QUESTOES_POR_PEDIDO } from "../lib/promptIA.js";
import { Bullet, Segmentado, Vazio, Voltar, ir } from "../componentes/ui.jsx";

const MAX_IA = 30;

/** Folha de rosto do caderno de prova: o simulado se configura como a capa de uma prova real. */
export default function SimuladoConfig() {
  const { meusConcursos, ativo, setAtivoId, banco, stats, progresso, servidor, ajustes, salvarQuestoesIA, setProva, prova, avisar, confirmar } = useStore();
  const [discSel, setDiscSel] = useState([]);
  const [total, setTotal] = useState(20);
  const [foco, setFoco] = useState("tudo");
  const [modo, setModo] = useState("prova");
  const [cronometro, setCronometro] = useState(true);
  const [usarIA, setUsarIA] = useState(false);
  const [gerando, setGerando] = useState(null);

  useEffect(() => {
    if (ativo) setDiscSel(ativo.disciplinas.map((d) => d.id));
  }, [ativo?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const banca = getBanca(ativo?.banca);

  const topicosFoco = useMemo(() => {
    if (!ativo || foco === "tudo") return null;
    const set = new Set();
    for (const cd of ativo.disciplinas) {
      for (const t of getDisciplina(cd.id)?.topicos || []) {
        const k = `${cd.id}.${t.id}`;
        if (foco === "fracos") {
          const a = taxaAcerto(stats.porTopico[k]);
          if (a !== null && a < 0.6) set.add(k);
        } else if (progressoTopico(progresso, cd.id, t.id) > 0) set.add(k);
      }
    }
    return set;
  }, [ativo, foco, stats, progresso]);

  const disponivel = useMemo(
    () => banco.filter((q) => discSel.includes(q.d) && serveParaFormato(q, banca.formato, banca.alternativas) && (!topicosFoco || topicosFoco.has(`${q.d}.${q.t}`))).length,
    [banco, discSel, banca, topicosFoco]
  );

  if (!ativo) {
    return (
      <Vazio titulo="Escolha um destino primeiro" texto="A prova segue a banca e as matérias do seu concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const totalProva = ativo.disciplinas.reduce((s, d) => s + d.q, 0);
  const opcoes = Array.from(new Set([10, 20, 30, 50, totalProva])).sort((a, b) => a - b);
  const efetivo = usarIA ? total : Math.min(total, disponivel);
  const minutos = Math.max(5, Math.ceil(efetivo * banca.minutosPorQuestao));
  const unidade = banca.formato === "ce" ? "itens" : "questões";
  const letraFinal = "ABCDE"[banca.alternativas - 1];

  const alternarDisc = (id) => setDiscSel((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const iniciar = async () => {
    if (!discSel.length) return avisar("Selecione ao menos uma matéria.", "erro");
    if (topicosFoco && !topicosFoco.size) {
      return avisar(foco === "fracos" ? "Ainda não há pontos fracos registrados. Faça uma prova geral primeiro." : "Marque etapas de estudo nas estações primeiro.", "erro");
    }
    let lista = banco;
    if (usarIA) {
      const pesos = ativo.disciplinas.filter((x) => discSel.includes(x.id));
      const alvo = distribuir(Math.min(total, MAX_IA), pesos, Object.fromEntries(pesos.map((p) => [p.id, MAX_QUESTOES_POR_PEDIDO])));
      const tarefas = Object.entries(alvo).filter(([, n]) => n > 0);
      setGerando({ feitos: 0, total: tarefas.length });
      const resultados = await Promise.allSettled(
        tarefas.map(([d, n]) => {
          const topicos = topicosFoco ? [...topicosFoco].filter((k) => k.startsWith(`${d}.`)).map((k) => k.split(".")[1]) : [];
          return gerarQuestoes({ banca: banca.id, disciplina: d, topicos, quantidade: n, concurso: ativo.nome }, ajustes.senha).finally(() =>
            setGerando((g) => g && { ...g, feitos: g.feitos + 1 })
          );
        })
      );
      setGerando(null);
      const novas = resultados.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      const falhas = resultados.filter((r) => r.status === "rejected");
      if (novas.length) salvarQuestoesIA(novas);
      if (falhas.length) avisar(`IA: ${falhas.length} matéria(s) sem questões novas (${falhas[0].reason?.message || "erro"}). Completando com o banco.`, "erro");
      lista = [...novas, ...banco];
    }
    const nova = montarSimulado({ concurso: ativo, bancaId: banca.id, total, disciplinas: discSel, topicos: topicosFoco, banco: lista, modo, cronometro });
    if (!nova.itens.length) return avisar("Nenhuma questão disponível com esses filtros.", "erro");
    if (nova.itens.length < total) avisar(`Caderno montado com ${nova.itens.length} ${unidade}, o máximo disponível para esses filtros.`);
    setProva(nova);
    ir("/prova");
  };

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />

      {prova && (
        <div className="aviso-faixa estatica">
          <Timer size={18} aria-hidden="true" />
          <span>Há um caderno aberto · {Object.keys(prova.respostas).length} de {prova.itens.length} respondidas</span>
          <span className="acoes-mini">
            <button className="btn-p" onClick={() => ir("/prova")}>Continuar</button>
            <button className="btn-p btn-p-sec" onClick={async () => { if (await confirmar({ titulo: "Descartar o caderno aberto?", texto: "As respostas dadas até agora serão perdidas.", botao: "Descartar", perigo: true })) setProva(null); }}>Descartar</button>
          </span>
        </div>
      )}

      <article className="folha-rosto">
        <header className="fr-cab">
          <span className="fr-banca">{banca.nome}</span>
          <span className="fr-tipo">Caderno de prova</span>
        </header>
        <div className="fr-titulo">
          {meusConcursos.length > 1 ? (
            <label className="fr-concurso">
              <span className="sr">Concurso</span>
              <select id="sim-concurso" value={ativo.id} onChange={(e) => setAtivoId(e.target.value)}>
                {meusConcursos.map((c) => <option key={c.id} value={c.id}>{c.orgao}</option>)}
              </select>
            </label>
          ) : (
            <h1 className="fr-orgao">{ativo.orgao}</h1>
          )}
          <p className="fr-cargo">{ativo.cargo}</p>
          <p className="fr-formato">
            {banca.formato === "ce" ? "Itens de julgamento · Certo ou Errado" : `Múltipla escolha · alternativas A a ${letraFinal}`}
            {" · "}<a href={`#/concurso/${ativo.id}`} className="link">trocar banca</a>
          </p>
        </div>

        <div className="fr-campo">
          <span className="fr-rot">Quantidade de {unidade}</span>
          <div className="caixas" role="radiogroup" aria-label={`Quantidade de ${unidade}`}>
            {opcoes.map((n) => (
              <button key={n} role="radio" aria-checked={total === n} className={`caixa ${total === n ? "marcada" : ""}`} onClick={() => setTotal(n)}>
                <strong>{n}</strong>
                <small>{n === totalProva ? "completa" : unidade}</small>
              </button>
            ))}
          </div>
          <small className="fr-ajuda">No banco, com esses filtros: {disponivel} {unidade}.{!usarIA && total > disponivel ? " O caderno usará todas." : ""}</small>
        </div>

        <div className="fr-campo">
          <span className="fr-rot">
            Matérias
            <button className="link botao-limpo" onClick={() => setDiscSel(discSel.length === ativo.disciplinas.length ? [] : ativo.disciplinas.map((d) => d.id))}>
              {discSel.length === ativo.disciplinas.length ? "limpar" : "todas"}
            </button>
          </span>
          <div className="linhas-toggle">
            {ativo.disciplinas.map((d) => {
              const disc = getDisciplina(d.id);
              const on = discSel.includes(d.id);
              return (
                <button key={d.id} className={`linha-toggle ${on ? "on" : ""}`} aria-pressed={on} onClick={() => alternarDisc(d.id)} style={{ "--cor": disc.cor }}>
                  <Bullet d={d.id} />
                  <span>{disc.nome}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="fr-grade">
          <div className="fr-campo">
            <span className="fr-rot">Foco</span>
            <Segmentado rotulo="Foco" valor={foco} onChange={setFoco} opcoes={[{ id: "tudo", nome: "Edital" }, { id: "fracos", nome: "Fracos" }, { id: "estudados", nome: "Estudados" }]} />
          </div>
          <div className="fr-campo">
            <span className="fr-rot">Correção</span>
            <Segmentado rotulo="Correção" valor={modo} onChange={setModo} opcoes={[{ id: "prova", nome: "No fim" }, { id: "treino", nome: "Na hora" }]} />
          </div>
        </div>

        <div className="fr-opcoes">
          <label className="fr-opcao">
            <input type="checkbox" className="chave" checked={cronometro} onChange={(e) => setCronometro(e.target.checked)} />
            <span><strong>Duração: {minutos} min</strong><small>Ritmo médio da {banca.nome}</small></span>
          </label>
          {servidor.ia && (
            <label className="fr-opcao">
              <input type="checkbox" className="chave" checked={usarIA} onChange={(e) => setUsarIA(e.target.checked)} />
              <span><strong>Incluir questões inéditas de IA</strong><small>Até {MAX_IA}, no estilo da {banca.nome} · cerca de 1 min</small></span>
            </label>
          )}
        </div>

        <div className="fr-instrucoes">
          <h2>Instruções</h2>
          <ol>
            <li>Este caderno terá {efetivo} {unidade} das matérias marcadas, na proporção do edital.</li>
            {banca.formato === "ce" ? (
              <li>Julgue cada item como CERTO ou ERRADO.{banca.penalidade ? " Cada item errado anula um item certo; itens em branco não descontam." : ""}</li>
            ) : (
              <li>Cada questão tem {banca.alternativas} alternativas e apenas uma correta.</li>
            )}
            <li>Marque as respostas no cartão-resposta. Você pode sair e voltar: o caderno fica salvo.</li>
          </ol>
        </div>

        <button className="btn-abrir" disabled={!!gerando} onClick={iniciar}>
          {gerando ? `Gerando questões com IA · ${gerando.feitos} de ${gerando.total}` : "Abrir o caderno"}
        </button>
      </article>

      <CartaoSemanal />
    </div>
  );
}
