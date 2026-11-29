import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { distribuir, montarSimulado, serveParaFormato, taxaAcerto } from "../lib/simulado.js";
import { progressoTopico } from "../lib/plano.js";
import { gerarQuestoes } from "../lib/api.js";
import { MAX_QUESTOES_POR_PEDIDO } from "../lib/promptIA.js";
import { Cabecalho, ChipBanca, Secao, Segmentado, Vazio, ir } from "../componentes/ui.jsx";

const MAX_IA = 30;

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
    () =>
      banco.filter(
        (q) => discSel.includes(q.d) && serveParaFormato(q, banca.formato, banca.alternativas) && (!topicosFoco || topicosFoco.has(`${q.d}.${q.t}`))
      ).length,
    [banco, discSel, banca, topicosFoco]
  );

  if (!ativo) {
    return (
      <Vazio icone="📝" titulo="Escolha um concurso primeiro" texto="O simulado segue a banca e as matérias do concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const totalProva = ativo.disciplinas.reduce((s, d) => s + d.q, 0);
  const opcoes = Array.from(new Set([10, 20, 30, 50, totalProva])).sort((a, b) => a - b);
  const efetivo = usarIA ? total : Math.min(total, disponivel);
  const minutos = Math.max(5, Math.ceil(efetivo * banca.minutosPorQuestao));

  const alternarDisc = (id) => setDiscSel((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const iniciar = async () => {
    if (!discSel.length) return avisar("Selecione ao menos uma disciplina.", "erro");
    if (topicosFoco && !topicosFoco.size) {
      return avisar(foco === "fracos" ? "Você ainda não tem pontos fracos registrados. Faça um simulado geral primeiro." : "Marque etapas de estudo nos tópicos primeiro.", "erro");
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
      if (falhas.length) avisar(`IA: ${falhas.length} disciplina(s) sem questões novas — ${falhas[0].reason?.message || "erro"}. Completando com o banco.`, "erro");
      lista = [...novas, ...banco];
    }
    const nova = montarSimulado({ concurso: ativo, bancaId: banca.id, total, disciplinas: discSel, topicos: topicosFoco, banco: lista, modo, cronometro });
    if (!nova.itens.length) return avisar("Nenhuma questão disponível com esses filtros.", "erro");
    if (nova.itens.length < total) avisar(`Montado com ${nova.itens.length} questões (o máximo disponível para esses filtros).`);
    setProva(nova);
    ir("/prova");
  };

  return (
    <div>
      <Cabecalho titulo="Simulado" sub="Prova no formato da banca do seu concurso" />

      {prova && (
        <div className="aviso">
          ⏱️ Há um simulado em andamento ({Object.keys(prova.respostas).length}/{prova.itens.length} respondidas).
          <div className="acoes">
            <button className="btn btn-pri" onClick={() => ir("/prova")}>Continuar</button>
            <button className="btn btn-sec" onClick={async () => { if (await confirmar({ titulo: "Descartar o simulado em andamento?", texto: "As respostas dadas até agora serão perdidas.", botao: "Descartar", perigo: true })) setProva(null); }}>Descartar</button>
          </div>
        </div>
      )}

      <div className="card form">
        {meusConcursos.length > 1 && (
          <label>
            Concurso
            <select className="campo" value={ativo.id} onChange={(e) => setAtivoId(e.target.value)}>
              {meusConcursos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        )}
        <div>
          <ChipBanca id={banca.id} />
          <p className="muted pequeno espaco-topo">
            {banca.formato === "ce"
              ? `Itens Certo/Errado. ${banca.penalidade ? "Cada item errado anula um certo — deixar em branco não desconta." : ""}`
              : `Múltipla escolha com ${banca.alternativas} alternativas (A a ${"ABCDE"[banca.alternativas - 1]}).`}{" "}
            <a href={`#/concurso/${ativo.id}`}>Trocar banca</a>
          </p>
        </div>
      </div>

      <Secao titulo="Quantas questões?" icone="🔢">
        <div className="chips-rolagem">
          {opcoes.map((n) => (
            <button key={n} className={`chip-filtro ${total === n ? "ativo" : ""}`} onClick={() => setTotal(n)}>
              {n === totalProva ? `Prova completa (${n})` : n}
            </button>
          ))}
        </div>
        <p className="muted pequeno">
          Banco disponível com esses filtros: <strong>{disponivel}</strong> {banca.formato === "ce" ? "itens" : "questões"}.
          {!usarIA && total > disponivel && " O simulado usará todas as disponíveis."}
        </p>
      </Secao>

      <Secao titulo="Matérias" icone="📚" extra={
        <button className="link botao-limpo" onClick={() => setDiscSel(discSel.length === ativo.disciplinas.length ? [] : ativo.disciplinas.map((d) => d.id))}>
          {discSel.length === ativo.disciplinas.length ? "Limpar" : "Todas"}
        </button>
      }>
        <div className="lista-check">
          {ativo.disciplinas.map((d) => {
            const disc = getDisciplina(d.id);
            return (
              <label key={d.id} className={`check-card ${discSel.includes(d.id) ? "on" : ""}`}>
                <input type="checkbox" checked={discSel.includes(d.id)} onChange={() => alternarDisc(d.id)} />
                <span>{disc.icone} {disc.nome}</span>
                <small className="muted">≈{d.q}</small>
              </label>
            );
          })}
        </div>
      </Secao>

      <Secao titulo="Foco" icone="🎯">
        <Segmentado
          rotulo="Foco do simulado"
          valor={foco}
          onChange={setFoco}
          opcoes={[{ id: "tudo", nome: "Todo o edital" }, { id: "fracos", nome: "Pontos fracos" }, { id: "estudados", nome: "Já estudei" }]}
        />
      </Secao>

      <Secao titulo="Como fazer" icone="⚙️">
        <Segmentado
          rotulo="Modo"
          valor={modo}
          onChange={setModo}
          opcoes={[{ id: "prova", nome: "Prova (gabarito no fim)" }, { id: "treino", nome: "Treino (corrige na hora)" }]}
        />
        <label className="check espaco-topo">
          <input type="checkbox" checked={cronometro} onChange={(e) => setCronometro(e.target.checked)} />
          <span>Cronometrar ({minutos} min — ritmo médio da {banca.nome})</span>
        </label>
        {servidor.ia && (
          <label className="check">
            <input type="checkbox" checked={usarIA} onChange={(e) => setUsarIA(e.target.checked)} />
            <span>✨ Incluir questões inéditas geradas por IA no estilo da {banca.nome} (até {MAX_IA}, leva cerca de 1 minuto)</span>
          </label>
        )}
      </Secao>

      <button className="btn btn-pri btn-bloco btn-grande" disabled={!!gerando} onClick={iniciar}>
        {gerando ? `Gerando questões com IA… (${gerando.feitos}/${gerando.total} matérias)` : `Começar simulado · ${efetivo} ${banca.formato === "ce" ? "itens" : "questões"}`}
      </button>
    </div>
  );
}
