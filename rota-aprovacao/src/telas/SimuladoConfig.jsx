import { useEffect, useMemo, useState } from "react";
import { Check, Clock, PenLine, Sparkles, Timer } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina } from "../data/disciplinas.js";
import { distribuir, montarSimulado, serveParaFormato, taxaAcerto } from "../lib/simulado.js";
import { progressoTopico } from "../lib/plano.js";
import { gerarQuestoes } from "../lib/api.js";
import { MAX_QUESTOES_POR_PEDIDO } from "../lib/promptIA.js";
import { Aba, Secao, Segmentado, Selo, Topo, Vazio, ir } from "../componentes/ui.jsx";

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
    () => banco.filter((q) => discSel.includes(q.d) && serveParaFormato(q, banca.formato, banca.alternativas) && (!topicosFoco || topicosFoco.has(`${q.d}.${q.t}`))).length,
    [banco, discSel, banca, topicosFoco]
  );

  if (!ativo) {
    return (
      <Vazio Icone={PenLine} titulo="Escolha um concurso primeiro" texto="O simulado segue a banca e as matérias do concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const totalProva = ativo.disciplinas.reduce((s, d) => s + d.q, 0);
  const opcoes = Array.from(new Set([10, 20, 30, 50, totalProva])).sort((a, b) => a - b);
  const efetivo = usarIA ? total : Math.min(total, disponivel);
  const minutos = Math.max(5, Math.ceil(efetivo * banca.minutosPorQuestao));
  const unidade = banca.formato === "ce" ? "itens" : "questões";

  const alternarDisc = (id) => setDiscSel((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const iniciar = async () => {
    if (!discSel.length) return avisar("Selecione ao menos uma matéria.", "erro");
    if (topicosFoco && !topicosFoco.size) {
      return avisar(foco === "fracos" ? "Ainda não há pontos fracos registrados. Faça um simulado geral primeiro." : "Marque etapas de estudo nos assuntos primeiro.", "erro");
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
    if (nova.itens.length < total) avisar(`Prova montada com ${nova.itens.length} ${unidade}, o máximo disponível para esses filtros.`);
    setProva(nova);
    ir("/prova");
  };

  return (
    <div>
      <Topo sobre="Simulado" titulo="Montar prova" sub={`No formato da ${banca.nome}, com as matérias do seu edital.`} />

      {prova && (
        <div className="faixa-aviso estatica">
          <Timer size={18} aria-hidden="true" />
          <span>Há um simulado em andamento · {Object.keys(prova.respostas).length} de {prova.itens.length} respondidas</span>
          <div className="acoes compactas">
            <button className="btn btn-mini" onClick={() => ir("/prova")}>Continuar</button>
            <button className="btn btn-mini btn-mini-claro" onClick={async () => { if (await confirmar({ titulo: "Descartar o simulado em andamento?", texto: "As respostas dadas até agora serão perdidas.", botao: "Descartar", perigo: true })) setProva(null); }}>Descartar</button>
          </div>
        </div>
      )}

      <div className="painel painel-banca">
        {meusConcursos.length > 1 && (
          <label className="campo-rotulo">
            Concurso
            <select id="sim-concurso" className="campo" value={ativo.id} onChange={(e) => setAtivoId(e.target.value)}>
              {meusConcursos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        )}
        <div className="painel-banca-linha">
          <Selo id={banca.id} />
          <a href={`#/concurso/${ativo.id}`} className="link pequeno">Trocar banca</a>
        </div>
        <p className="texto-2 pequeno">
          {banca.formato === "ce"
            ? `Itens de Certo ou Errado.${banca.penalidade ? " Cada item errado anula um certo; em branco não desconta." : ""}`
            : `Múltipla escolha com ${banca.alternativas} alternativas (A a ${"ABCDE"[banca.alternativas - 1]}).`}
        </p>
      </div>

      <Secao sobre="Tamanho" titulo="Quantas questões?">
        <div className="numeros-escolha" role="radiogroup" aria-label="Quantidade de questões">
          {opcoes.map((n) => (
            <button key={n} role="radio" aria-checked={total === n} className={total === n ? "ativo" : ""} onClick={() => setTotal(n)}>
              <strong>{n}</strong>
              <small>{n === totalProva ? "prova completa" : unidade}</small>
            </button>
          ))}
        </div>
        <p className="texto-3 pequeno">
          Disponível no banco com esses filtros: {disponivel} {unidade}.
          {!usarIA && total > disponivel && " A prova usará todas as disponíveis."}
        </p>
      </Secao>

      <Secao sobre="Conteúdo" titulo="Matérias" extra={
        <button className="link botao-limpo" onClick={() => setDiscSel(discSel.length === ativo.disciplinas.length ? [] : ativo.disciplinas.map((d) => d.id))}>
          {discSel.length === ativo.disciplinas.length ? "Limpar" : "Marcar todas"}
        </button>
      }>
        <div className="materias-escolha">
          {ativo.disciplinas.map((d) => {
            const disc = getDisciplina(d.id);
            const on = discSel.includes(d.id);
            return (
              <button key={d.id} className={`materia ${on ? "on" : ""}`} aria-pressed={on} onClick={() => alternarDisc(d.id)}>
                <Aba d={d.id} />
                <span className="materia-nome">{disc.nome}</span>
                <span className="materia-check" aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span>
              </button>
            );
          })}
        </div>
      </Secao>

      <Secao sobre="Foco" titulo="O que priorizar">
        <Segmentado rotulo="Foco do simulado" valor={foco} onChange={setFoco}
          opcoes={[{ id: "tudo", nome: "Todo o edital" }, { id: "fracos", nome: "Pontos fracos" }, { id: "estudados", nome: "Já estudei" }]} />
      </Secao>

      <Secao sobre="Regras" titulo="Como fazer">
        <Segmentado rotulo="Modo" valor={modo} onChange={setModo}
          opcoes={[{ id: "prova", nome: "Prova · gabarito no fim" }, { id: "treino", nome: "Treino · corrige na hora" }]} />
        <div className="opcoes-lista">
          <label className="opcao">
            <Clock size={18} aria-hidden="true" />
            <span><strong>Cronometrar</strong><small>{minutos} min, ritmo médio da {banca.nome}</small></span>
            <input type="checkbox" className="chave" checked={cronometro} onChange={(e) => setCronometro(e.target.checked)} />
          </label>
          {servidor.ia && (
            <label className="opcao">
              <Sparkles size={18} aria-hidden="true" />
              <span><strong>Incluir questões inéditas de IA</strong><small>Até {MAX_IA}, no estilo da {banca.nome}. Leva cerca de 1 minuto.</small></span>
              <input type="checkbox" className="chave" checked={usarIA} onChange={(e) => setUsarIA(e.target.checked)} />
            </label>
          )}
        </div>
      </Secao>

      <button className="btn btn-pri btn-bloco btn-grande" disabled={!!gerando} onClick={iniciar}>
        {gerando
          ? `Gerando questões com IA · ${gerando.feitos} de ${gerando.total} matérias`
          : <>Iniciar prova <span className="btn-detalhe">{efetivo} {unidade}{cronometro ? ` · ${minutos} min` : ""}</span></>}
      </button>
    </div>
  );
}
