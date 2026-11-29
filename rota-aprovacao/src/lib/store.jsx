import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAPA_CONCURSOS } from "../data/concursos.js";
import { BANCO } from "../data/questoes/index.js";
import { getBanca } from "../data/bancas.js";
import { estatisticas } from "./simulado.js";
import { statusServidor, enviarRegistro } from "./api.js";
import { ETAPAS } from "./plano.js";
import { hojeISO, segundaDaSemana } from "./datas.js";
import * as srs from "./revisao.js";
import { registrar as registrarAtividade, sequencia as calcularSequencia } from "./atividade.js";
import { CONFIG_PADRAO, gerarSemana } from "./cronograma.js";

const Ctx = createContext(null);
const MAX_HISTORICO = 60;
const MAX_QUESTOES_IA = 400;
const MAX_FILA = 150;
const VERSAO = "1.2.0";
export const VARIANTES_PRECO = [
  { id: "A", preco: "14,90" },
  { id: "B", preco: "19,90" },
  { id: "C", preco: "29,90" },
];

function ler(chave, inicial) {
  const padrao = () => (typeof inicial === "function" ? inicial() : inicial);
  try {
    const v = localStorage.getItem(chave);
    return v === null ? padrao() : JSON.parse(v);
  } catch {
    return padrao();
  }
}

function usePersist(chave, inicial) {
  const [valor, setValor] = useState(() => ler(chave, inicial));
  useEffect(() => {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      /* armazenamento indisponível ou cheio */
    }
  }, [chave, valor]);
  return [valor, setValor];
}

function idAleatorio() {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const CHAVES = [
  "ra_meus", "ra_custom", "ra_ativo", "ra_progresso", "ra_historico", "ra_qia", "ra_prova", "ra_ajustes",
  "ra_revisoes", "ra_atividade", "ra_cronograma", "ra_reportes", "ra_videos", "ra_redacoes", "ra_validacao", "ra_lembrete",
];

export function StoreProvider({ children }) {
  const [meus, setMeus] = usePersist("ra_meus", []);
  const [custom, setCustom] = usePersist("ra_custom", []);
  const [ativoId, setAtivoId] = usePersist("ra_ativo", null);
  const [progresso, setProgresso] = usePersist("ra_progresso", {});
  const [historico, setHistorico] = usePersist("ra_historico", []);
  const [questoesIA, setQuestoesIA] = usePersist("ra_qia", []);
  const [prova, setProva] = usePersist("ra_prova", null);
  const [ajustes, setAjustes] = usePersist("ra_ajustes", { tema: "auto", ytKey: "", senha: "", canal: "", soRevisadas: false });
  const [revisoes, setRevisoes] = usePersist("ra_revisoes", {});
  const [atividade, setAtividade] = usePersist("ra_atividade", {});
  const [cronograma, setCronograma] = usePersist("ra_cronograma", { config: CONFIG_PADRAO, semana: null, feitos: {} });
  const [reportes, setReportes] = usePersist("ra_reportes", []);
  const [videosExtras, setVideosExtras] = usePersist("ra_videos", {});
  const [redacoes, setRedacoes] = usePersist("ra_redacoes", []);
  const [validacao, setValidacao] = usePersist("ra_validacao", () => ({
    anonimo: idAleatorio(),
    variante: VARIANTES_PRECO[Math.floor(Math.random() * VARIANTES_PRECO.length)].id,
    consentimento: null,
    ultimoUso: null,
    npsEm: null,
    fila: [],
  }));
  const [lembrete, setLembrete] = usePersist("ra_lembrete", { meta: 20, hora: "19:00", dias: ["1", "2", "3", "4", "5"], push: false });
  const [servidor, setServidor] = useState({ ia: false, youtube: false, senha: false, registro: false, push: false, verificando: true });
  const [toast, setToast] = useState(null);
  const [dialogo, setDialogo] = useState(null);
  const timer = useRef(null);
  const hoje = hojeISO();

  useEffect(() => {
    statusServidor().then((s) => setServidor({ ...s, verificando: false }));
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    if (ajustes.tema === "claro") el.dataset.theme = "light";
    else if (ajustes.tema === "escuro") el.dataset.theme = "dark";
    else delete el.dataset.theme;
  }, [ajustes.tema]);

  const avisar = useCallback((msg, tipo = "ok") => {
    setToast({ msg, tipo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  /** Confirmação dentro do app (o confirm() do navegador não funciona em todos os lugares). */
  const confirmar = useCallback(
    ({ titulo, texto = "", botao = "Confirmar", perigo = false }) =>
      new Promise((resolve) => setDialogo({ titulo, texto, botao, perigo, resolve })),
    []
  );
  const responderDialogo = useCallback((ok) => {
    setDialogo((d) => {
      d?.resolve(ok);
      return null;
    });
  }, []);

  // ---------- Concursos ----------
  const resolver = useCallback(
    (id) => {
      const base = MAPA_CONCURSOS[id] || custom.find((c) => c.id === id);
      if (!base) return null;
      const meu = meus.find((m) => m.id === id) || {};
      return {
        ...base,
        nome: `${base.orgao} — ${base.cargo}`,
        banca: meu.banca || base.banca,
        bancaOriginal: base.banca,
        dataProva: meu.dataProva || "",
        personalizado: !MAPA_CONCURSOS[id],
        meu: meus.some((m) => m.id === id),
      };
    },
    [meus, custom]
  );

  const meusConcursos = useMemo(() => meus.map((m) => resolver(m.id)).filter(Boolean), [meus, resolver]);
  const ativo = useMemo(() => resolver(ativoId) || meusConcursos[0] || null, [ativoId, meusConcursos, resolver]);

  const adicionarConcurso = useCallback(
    (id) => {
      setMeus((l) => (l.some((m) => m.id === id) ? l : [...l, { id }]));
      setAtivoId((a) => a || id);
    },
    [setMeus, setAtivoId]
  );

  const removerConcurso = useCallback(
    (id) => {
      setMeus((l) => l.filter((m) => m.id !== id));
      setAtivoId((a) => (a === id ? null : a));
    },
    [setMeus, setAtivoId]
  );

  const atualizarMeu = useCallback((id, patch) => setMeus((l) => l.map((m) => (m.id === id ? { ...m, ...patch } : m))), [setMeus]);

  const criarCustom = useCallback(
    (dados) => {
      const id = `custom-${Date.now().toString(36)}`;
      setCustom((l) => [...l, { ...dados, id, area: "Personalizado", escolaridade: dados.escolaridade || "" }]);
      setMeus((l) => [...l, { id }]);
      setAtivoId(id);
      return id;
    },
    [setCustom, setMeus, setAtivoId]
  );

  // ---------- Atividade (sequência e meta) ----------
  const anotar = useCallback((campo, qtd) => setAtividade((a) => registrarAtividade(a, campo, qtd, hojeISO())), [setAtividade]);

  // ---------- Estudo ----------
  const marcarEtapa = useCallback(
    (d, t, etapa, valor) => {
      const k = `${d}.${t}`;
      const anterior = progresso[k] || {};
      const novo = { ...anterior, [etapa]: valor };
      setProgresso((p) => ({ ...p, [k]: { ...(p[k] || {}), [etapa]: valor } }));
      if (valor && !anterior[etapa]) anotar("etapas", 1);
      if (valor && ETAPAS.every((e) => novo[e.id])) setRevisoes((r) => srs.agendarTopico(r, d, t, hojeISO()));
      // conclui o bloco do cronograma desta semana que pedia esta etapa
      if (valor) {
        setCronograma((c) => {
          const bloco = c.semana?.blocos.find((b) => b.tipo === "estudo" && b.d === d && b.t === t && b.etapa === etapa && !c.feitos?.[b.id]);
          return bloco ? { ...c, feitos: { ...c.feitos, [bloco.id]: true } } : c;
        });
      }
    },
    [progresso, setProgresso, anotar, setRevisoes, setCronograma]
  );

  const salvarResultado = useCallback(
    (r) => {
      setHistorico((h) => [r, ...h.filter((x) => x.id !== r.id)].slice(0, MAX_HISTORICO));
      setRevisoes((e) => srs.aplicarResultado(e, r, hojeISO()));
      anotar("questoes", r.certas + r.erradas);
      if (r.revisao) anotar("revisoes", r.total);
      else anotar("provas", 1);
    },
    [setHistorico, setRevisoes, anotar]
  );

  /** Cartão de revisão respondido de cabeça: acertou sobe na escada, errou volta amanhã. */
  const responderCarta = useCallback(
    ({ id, d, t }, acertou) => {
      const h = hojeISO();
      setRevisoes((e) => (acertou ? srs.registrarAcerto(e, srs.chaveQuestao(id), h) : srs.agendarErro(e, { id, d, t }, h)));
      anotar("revisoes", 1);
    },
    [setRevisoes, anotar]
  );

  const revisarAssunto = useCallback(
    (d, t) => {
      setRevisoes((e) => srs.revisarTopico(e, d, t, hojeISO()));
      anotar("revisoes", 1);
    },
    [setRevisoes, anotar]
  );

  const revisoesHoje = useMemo(() => srs.pendentes(revisoes, hoje), [revisoes, hoje]);

  // ---------- Banco de questões ----------
  const salvarQuestoesIA = useCallback(
    (lista) => setQuestoesIA((q) => [...lista.map((x) => ({ ...x, status: x.status || "pendente" })), ...q].slice(0, MAX_QUESTOES_IA)),
    [setQuestoesIA]
  );
  const atualizarQuestaoIA = useCallback((id, patch) => setQuestoesIA((l) => l.map((q) => (q.id === id ? { ...q, ...patch } : q))), [setQuestoesIA]);
  const banco = useMemo(
    () => [...BANCO, ...questoesIA.filter((q) => q.status !== "rejeitada" && (!ajustes.soRevisadas || q.status === "aprovada"))],
    [questoesIA, ajustes.soRevisadas]
  );
  const stats = useMemo(() => estatisticas(historico), [historico]);

  // ---------- Envio para a planilha (com fila quando offline/sem servidor) ----------
  const registrar = useCallback(
    async (tipo, dados) => {
      const item = { tipo, dados: { ...dados }, em: Date.now() };
      if (servidor.registro) {
        try {
          await enviarRegistro(item);
          return true;
        } catch {
          /* cai na fila */
        }
      }
      setValidacao((v) => ({ ...v, fila: [...(v.fila || []), item].slice(-MAX_FILA) }));
      return false;
    },
    [servidor.registro, setValidacao]
  );

  // esvazia a fila quando o servidor de registro estiver disponível
  useEffect(() => {
    if (!servidor.registro || !validacao.fila?.length) return;
    let vivo = true;
    (async () => {
      const enviados = [];
      for (const item of validacao.fila) {
        try {
          await enviarRegistro(item);
          enviados.push(item.em);
        } catch {
          break;
        }
      }
      if (vivo && enviados.length) setValidacao((v) => ({ ...v, fila: (v.fila || []).filter((i) => !enviados.includes(i.em)) }));
    })();
    return () => {
      vivo = false;
    };
  }, [servidor.registro]); // eslint-disable-line react-hooks/exhaustive-deps

  const registrarEvento = useCallback(
    (nome, detalhe = "") => {
      if (validacao.consentimento !== true) return;
      registrar("evento", { anonimo: validacao.anonimo, nome, variante: validacao.variante, detalhe });
    },
    [validacao.consentimento, validacao.anonimo, validacao.variante, registrar]
  );

  // estatística anônima de uso: um aviso por dia de uso (mede quem volta)
  useEffect(() => {
    if (servidor.verificando || validacao.consentimento !== true || validacao.ultimoUso === hoje) return;
    const etapas = Object.values(progresso).reduce((s, p) => s + ETAPAS.filter((e) => p[e.id]).length, 0);
    const questoes = Object.values(atividade).reduce((s, d) => s + (d.questoes || 0), 0);
    registrar("uso", {
      anonimo: validacao.anonimo,
      dia: hoje,
      concurso: ativo?.id || "",
      banca: ativo ? getBanca(ativo.banca).id : "",
      questoes,
      etapas,
      provas: historico.length,
      sequencia: calcularSequencia(atividade, hoje).dias,
      versao: VERSAO,
    });
    setValidacao((v) => ({ ...v, ultimoUso: hoje }));
  }, [servidor.verificando, validacao.consentimento, validacao.ultimoUso]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Reportes de erro ----------
  const reportar = useCallback(
    (item, motivo, comentario) => {
      const r = {
        id: `rep-${Date.now().toString(36)}`,
        questao: item.fonte || item.id,
        d: item.d,
        t: item.t,
        motivo,
        comentario,
        texto: String(item.afirmacao || item.enunciado || item.q || item.ce || "").slice(0, 400),
        banca: item.banca || "",
        origem: item.origem || "banco",
        data: new Date().toISOString(),
        resolvido: false,
      };
      setReportes((l) => [r, ...l].slice(0, 300));
      registrar("reporte", { ...r, anonimo: validacao.anonimo });
    },
    [setReportes, registrar, validacao.anonimo]
  );

  // ---------- Cronograma ----------
  const semanaAtual = segundaDaSemana(hoje);

  /** Monta (ou refaz) a semana do concurso ativo. Os blocos já feitos são esquecidos. */
  const refazerCronograma = useCallback(
    (config) => {
      if (!ativo) return;
      setCronograma((c) => {
        const cfg = config || c.config || CONFIG_PADRAO;
        const semana = gerarSemana({ concurso: ativo, progresso, stats, revisoesPendentes: revisoesHoje.length, config: cfg, segunda: semanaAtual });
        return { ...c, config: cfg, semana: { ...semana, concursoId: ativo.id, geradoEm: hojeISO() }, feitos: {} };
      });
    },
    [ativo, progresso, stats, revisoesHoje.length, semanaAtual, setCronograma]
  );

  // semana nova ou outro concurso: o cronograma se refaz sozinho
  useEffect(() => {
    const s = cronograma.semana;
    if (ativo && (!s || s.segunda !== semanaAtual || s.concursoId !== ativo.id)) refazerCronograma();
  }, [ativo?.id, semanaAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  const valor = {
    meus, meusConcursos, ativo, setAtivoId, resolver, adicionarConcurso, removerConcurso, atualizarMeu, criarCustom,
    custom, setCustom, progresso, setProgresso, marcarEtapa,
    historico, setHistorico, salvarResultado, stats,
    questoesIA, setQuestoesIA, salvarQuestoesIA, atualizarQuestaoIA, banco,
    prova, setProva,
    ajustes, setAjustes,
    revisoes, setRevisoes, revisoesHoje, responderCarta, revisarAssunto,
    atividade, setAtividade,
    cronograma, setCronograma, semanaAtual, refazerCronograma,
    reportes, setReportes, reportar,
    videosExtras, setVideosExtras,
    redacoes, setRedacoes,
    validacao, setValidacao, registrar, registrarEvento,
    lembrete, setLembrete,
    servidor,
    hoje,
    toast, avisar,
    dialogo, confirmar, responderDialogo,
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useStore() {
  return useContext(Ctx);
}
