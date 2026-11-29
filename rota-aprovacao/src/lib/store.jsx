import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAPA_CONCURSOS } from "../data/concursos.js";
import { BANCO } from "../data/questoes/index.js";
import { estatisticas } from "./simulado.js";
import { statusServidor } from "./api.js";

const Ctx = createContext(null);
const MAX_HISTORICO = 60;
const MAX_QUESTOES_IA = 400;

function ler(chave, inicial) {
  try {
    const v = localStorage.getItem(chave);
    return v === null ? inicial : JSON.parse(v);
  } catch {
    return inicial;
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

export const CHAVES = ["ra_meus", "ra_custom", "ra_ativo", "ra_progresso", "ra_historico", "ra_qia", "ra_prova", "ra_ajustes"];

export function StoreProvider({ children }) {
  const [meus, setMeus] = usePersist("ra_meus", []);
  const [custom, setCustom] = usePersist("ra_custom", []);
  const [ativoId, setAtivoId] = usePersist("ra_ativo", null);
  const [progresso, setProgresso] = usePersist("ra_progresso", {});
  const [historico, setHistorico] = usePersist("ra_historico", []);
  const [questoesIA, setQuestoesIA] = usePersist("ra_qia", []);
  const [prova, setProva] = usePersist("ra_prova", null);
  const [ajustes, setAjustes] = usePersist("ra_ajustes", { tema: "auto", ytKey: "", senha: "", canal: "" });
  const [servidor, setServidor] = useState({ ia: false, youtube: false, senha: false, verificando: true });
  const [toast, setToast] = useState(null);
  const [dialogo, setDialogo] = useState(null);
  const timer = useRef(null);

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

  const atualizarMeu = useCallback(
    (id, patch) => setMeus((l) => l.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    [setMeus]
  );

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

  const marcarEtapa = useCallback(
    (d, t, etapa, valor) =>
      setProgresso((p) => {
        const k = `${d}.${t}`;
        return { ...p, [k]: { ...(p[k] || {}), [etapa]: valor } };
      }),
    [setProgresso]
  );

  const salvarResultado = useCallback(
    (r) => setHistorico((h) => [r, ...h.filter((x) => x.id !== r.id)].slice(0, MAX_HISTORICO)),
    [setHistorico]
  );

  const salvarQuestoesIA = useCallback(
    (lista) => setQuestoesIA((q) => [...lista, ...q].slice(0, MAX_QUESTOES_IA)),
    [setQuestoesIA]
  );

  const banco = useMemo(() => [...BANCO, ...questoesIA], [questoesIA]);
  const stats = useMemo(() => estatisticas(historico), [historico]);

  const valor = {
    meus, meusConcursos, ativo, setAtivoId, resolver, adicionarConcurso, removerConcurso, atualizarMeu, criarCustom,
    custom, setCustom, progresso, setProgresso, marcarEtapa,
    historico, setHistorico, salvarResultado, stats,
    questoesIA, setQuestoesIA, salvarQuestoesIA, banco,
    prova, setProva,
    ajustes, setAjustes,
    servidor,
    toast, avisar,
    dialogo, confirmar, responderDialogo,
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useStore() {
  return useContext(Ctx);
}
