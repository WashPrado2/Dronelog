import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAPA_CONCURSOS } from "../data/concursos.js";
import { montarDisciplinaDoEdital, registrarDisciplinas } from "../data/disciplinas.js";
import { BANCO } from "../data/questoes/index.js";
import { getBanca } from "../data/bancas.js";
import { estatisticas } from "./simulado.js";
import { statusServidor, enviarRegistro, buscarAbertos, lerRequisitosConcurso, atualizarPreferenciasPush } from "./api.js";
import { ETAPAS } from "./plano.js";
import { hojeISO, segundaDaSemana } from "./datas.js";
import * as srs from "./revisao.js";
import { registrar as registrarAtividade, sequencia as calcularSequencia } from "./atividade.js";
import { CONFIG_PADRAO, gerarSemana } from "./cronograma.js";
import { correspondenciaCatalogo, paraDestino, situacaoHoje } from "./abertos.js";
import { SNAPSHOT_ABERTOS } from "../data/abertos-snapshot.js";
import { calcularAlertas } from "./alertas.js";

const Ctx = createContext(null);
const MAX_HISTORICO = 60;
const MAX_QUESTOES_IA = 400;
const MAX_FILA = 150;
const VERSAO = "1.3.0";
const ABERTOS_VALIDADE_MS = 3 * 3600 * 1000;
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
  "ra_perfil", "ra_disciplinas", "ra_salvos",
];

export function StoreProvider({ children }) {
  // matérias criadas pelo edital: registradas antes de qualquer tela usar getDisciplina
  const [disciplinasExtras, setDisciplinasExtras] = usePersist("ra_disciplinas", []);
  // registra durante o render do provedor, antes de as telas filhas chamarem getDisciplina
  useMemo(() => registrarDisciplinas(disciplinasExtras), [disciplinasExtras]);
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
  const [abertosCache, setAbertosCache] = usePersist("ra_abertos", null);
  const [abertosVistos, setAbertosVistos] = usePersist("ra_abertos_vistos", null);
  const [abertosEstado, setAbertosEstado] = useState({ carregando: false, erro: null });
  const [perfil, setPerfil] = usePersist("ra_perfil", { cursos: [], nivel: "" });
  const [requisitosLocais, setRequisitosLocais] = usePersist("ra_requisitos", {});
  const [salvos, setSalvos] = usePersist("ra_salvos", []);
  const [dispensados, setDispensados] = usePersist("ra_alertas_dispensados", {});
  const [servidor, setServidor] = useState({ ia: false, youtube: false, senha: false, registro: false, push: false, abertos: false, atualizacao: false, verificando: true });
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
        disciplinas: meu.disciplinas?.length ? meu.disciplinas : base.disciplinas,
        disciplinasDoEdital: Boolean(meu.disciplinas?.length),
        editalUrl: meu.editalUrl || base.editalUrl || "",
        abertoId: meu.abertoId || base.abertoId || "",
        cargo: meu.cargo || base.cargo,
        escolaridade: meu.escolaridade || base.escolaridade,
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
      setCustom((l) => [...l, { ...dados, id, area: dados.area || "Personalizado", escolaridade: dados.escolaridade || "" }]);
      setMeus((l) => [...l, { id }]);
      setAtivoId(id);
      return id;
    },
    [setCustom, setMeus, setAtivoId]
  );

  /** Transforma um concurso aberto em destino: usa a trilha pronta do catálogo ou cria uma sob medida. */
  const estudarAberto = useCallback(
    (item, cargo = "") => {
      const doCatalogo = correspondenciaCatalogo(item);
      if (doCatalogo) {
        setMeus((l) => {
          const extra = { banca: item.banca, editalUrl: item.link, abertoId: item.id };
          return l.some((m) => m.id === doCatalogo) ? l.map((m) => (m.id === doCatalogo ? { ...m, ...extra } : m)) : [...l, { id: doCatalogo, ...extra }];
        });
        setAtivoId(doCatalogo);
        return { id: doCatalogo, pronto: true };
      }
      const existente = custom.find((x) => x.abertoId === item.id);
      if (existente) {
        setMeus((l) => (l.some((m) => m.id === existente.id) ? l : [...l, { id: existente.id }]));
        setAtivoId(existente.id);
        return { id: existente.id, pronto: false };
      }
      return { id: criarCustom(paraDestino(item, cargo)), pronto: false };
    },
    [custom, setMeus, setAtivoId, criarCustom]
  );

  /** Aplica ao destino o que a IA leu no edital (matérias, data da prova, cargo). */
  const aplicarEdital = useCallback(
    (id, edital) => {
      // matérias que o app não tinha viram linhas novas no mapa, com os assuntos do edital
      const novas = (edital.novas || []).map((m) => ({ ...montarDisciplinaDoEdital({ nome: m.nome, topicos: m.assuntos }), q: m.q }));
      if (novas.length) {
        const defs = novas.map(({ q, ...d }) => d);
        registrarDisciplinas(defs);
        setDisciplinasExtras((l) => [...l.filter((x) => !defs.some((d) => d.id === x.id)), ...defs]);
      }
      const disciplinas = [...edital.disciplinas, ...novas.map((n) => ({ id: n.id, q: n.q }))];
      edital = { ...edital, disciplinas };
      const patch = { disciplinas: edital.disciplinas };
      if (edital.dataProva) patch.dataProva = edital.dataProva;
      if (edital.cargo) patch.cargo = edital.cargo;
      if (edital.escolaridade) patch.escolaridade = edital.escolaridade;
      setMeus((l) => l.map((m) => (m.id === id ? { ...m, ...patch } : m)));
      setCustom((l) => l.map((x) => (x.id === id ? { ...x, disciplinas: edital.disciplinas, ...(edital.cargo ? { cargo: edital.cargo } : {}), ...(edital.escolaridade ? { escolaridade: edital.escolaridade } : {}) } : x)));
      // o cronograma da semana passa a seguir as novas matérias
      setCronograma((c) => ({ ...c, semana: null }));
    },
    [setMeus, setCustom, setCronograma, setDisciplinasExtras]
  );

  // ---------- Concursos abertos (lista atualizada todo dia) ----------
  const recarregarAbertos = useCallback(async () => {
    setAbertosEstado({ carregando: true, erro: null });
    try {
      const dados = await buscarAbertos();
      if (dados?.concursos?.length) setAbertosCache({ ...dados, buscadoEm: Date.now() });
      setAbertosEstado({ carregando: false, erro: dados?.concursos?.length ? null : "A lista ainda está vazia: a primeira atualização roda de madrugada." });
    } catch (e) {
      setAbertosEstado({ carregando: false, erro: e.message });
    }
  }, [setAbertosCache]);

  useEffect(() => {
    if (!servidor.abertos) return;
    if (!abertosCache || Date.now() - (abertosCache.buscadoEm || 0) > ABERTOS_VALIDADE_MS) recarregarAbertos();
  }, [servidor.abertos]); // eslint-disable-line react-hooks/exhaustive-deps

  const abertos = useMemo(() => {
    const base = abertosCache?.concursos?.length ? abertosCache : SNAPSHOT_ABERTOS;
    return {
      ...base,
      snapshot: !abertosCache?.concursos?.length,
      concursos: base.concursos.map((c) => ({ ...c, situacao: situacaoHoje(c, hoje), requisitos: c.requisitos || requisitosLocais[c.id] || null })),
    };
  }, [abertosCache, hoje, requisitosLocais]);

  /** Pede à IA os requisitos de formação de um concurso (fica guardado no aparelho e no servidor). */
  const buscarRequisitos = useCallback(
    async (id) => {
      const r = await lerRequisitosConcurso(id, ajustes.senha);
      setRequisitosLocais((m) => ({ ...m, [id]: r }));
      return r;
    },
    [ajustes.senha, setRequisitosLocais]
  );

  const abertosNovos = useMemo(() => {
    if (!abertosVistos) return [];
    const vistos = new Set(abertosVistos);
    return abertos.concursos.filter((c) => !vistos.has(c.id)).map((c) => c.id);
  }, [abertos, abertosVistos]);

  const marcarAbertosVistos = useCallback(() => setAbertosVistos(abertos.concursos.map((c) => c.id)), [abertos, setAbertosVistos]);

  // ---------- Alertas ----------
  const alternarSalvo = useCallback((id) => setSalvos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-100))), [setSalvos]);
  const salvosEfetivos = useMemo(() => [...new Set([...salvos, ...meus.map((m) => m.abertoId).filter(Boolean), ...custom.map((c) => c.abertoId).filter(Boolean)])], [salvos, meus, custom]);
  const alertas = useMemo(() => {
    const lista = calcularAlertas({ concursos: abertos.concursos, perfil, salvos: salvosEfetivos, novos: new Set(abertosNovos), destinos: meusConcursos, hoje });
    return lista.filter((a) => dispensados[a.id] !== hoje);
  }, [abertos, perfil, salvosEfetivos, abertosNovos, meusConcursos, hoje, dispensados]);
  const dispensarAlerta = useCallback((id) => setDispensados((m) => {
    const limpo = Object.fromEntries(Object.entries(m).filter(([, d]) => d === hoje));
    return { ...limpo, [id]: hoje };
  }), [setDispensados, hoje]);

  useEffect(() => {
    if (!lembrete.push || !servidor.push) return;
    const id = setTimeout(() => atualizarPreferenciasPush({ dias: lembrete.dias, perfil, salvos: salvosEfetivos }).catch(() => {}), 1500);
    return () => clearTimeout(id);
  }, [lembrete.push, servidor.push, lembrete.dias, perfil, salvosEfetivos]); // eslint-disable-line react-hooks/exhaustive-deps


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
  }, [ativo?.id, semanaAtual, !cronograma.semana]); // eslint-disable-line react-hooks/exhaustive-deps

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
    abertos, abertosEstado, abertosNovos, recarregarAbertos, marcarAbertosVistos, estudarAberto, aplicarEdital,
    perfil, setPerfil, buscarRequisitos, disciplinasExtras,
    salvos: salvosEfetivos, alternarSalvo, alertas, dispensarAlerta,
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
