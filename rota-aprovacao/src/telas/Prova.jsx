import { useCallback, useEffect, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { corrigir } from "../lib/simulado.js";
import { Vazio, ir } from "../componentes/ui.jsx";
import { Correcao, Enunciado, LETRAS, Rotulo } from "../componentes/Questao.jsx";

function relogio(seg) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Prova() {
  const { prova, setProva, salvarResultado, avisar, confirmar } = useStore();
  const [mapa, setMapa] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  const temTempo = !!prova?.duracaoMin;
  useEffect(() => {
    if (!temTempo) return;
    const i = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(i);
  }, [temTempo]);

  const restante = prova && temTempo ? Math.max(0, prova.duracaoMin * 60 - Math.floor((agora - prova.inicio) / 1000)) : null;

  const finalizar = useCallback(
    async (porTempo = false) => {
      if (!prova) return;
      const brancos = prova.itens.filter((i) => prova.respostas[i.uid] === undefined).length;
      if (!porTempo) {
        const ok = await confirmar({
          titulo: "Finalizar o simulado?",
          texto: brancos ? `Você deixou ${brancos} ${brancos === 1 ? "questão" : "questões"} em branco.` : "Você respondeu todas as questões.",
          botao: "Finalizar e ver resultado",
        });
        if (!ok) return;
      }
      const r = corrigir(prova);
      salvarResultado(r);
      setProva(null);
      if (porTempo) avisar("⏰ Tempo esgotado! Simulado finalizado.");
      ir(`/resultado/${r.id}`);
    },
    [prova, salvarResultado, setProva, avisar, confirmar]
  );

  useEffect(() => {
    if (restante === 0) finalizar(true);
  }, [restante, finalizar]);

  const item = prova?.itens[prova.atual];
  const resp = item ? prova.respostas[item.uid] : undefined;
  const travado = prova?.modo === "treino" && resp !== undefined;

  const responder = useCallback(
    (v) => {
      if (!item || travado) return;
      setProva((p) => {
        const r = { ...p.respostas };
        if (r[item.uid] === v) delete r[item.uid];
        else r[item.uid] = v;
        return { ...p, respostas: r };
      });
    },
    [item, travado, setProva]
  );

  const irPara = useCallback(
    (i) => setProva((p) => ({ ...p, atual: Math.max(0, Math.min(p.itens.length - 1, i)) })),
    [setProva]
  );

  useEffect(() => {
    if (!item) return;
    const f = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (e.key === "ArrowRight") irPara(prova.atual + 1);
      else if (e.key === "ArrowLeft") irPara(prova.atual - 1);
      else if (item.tipo === "ce" && k === "C") responder(true);
      else if (item.tipo === "ce" && k === "E") responder(false);
      else if (item.tipo === "me" && LETRAS.slice(0, item.alternativas.length).includes(k)) responder(LETRAS.indexOf(k));
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [item, prova?.atual, irPara, responder]);

  if (!prova || !item) {
    return (
      <Vazio icone="📝" titulo="Nenhum simulado em andamento">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Montar simulado</button>
      </Vazio>
    );
  }

  const banca = getBanca(prova.banca);
  const respondidas = Object.keys(prova.respostas).length;
  const n = prova.itens.length;
  const marcada = !!prova.marcadas?.[item.uid];

  return (
    <div className="prova">
      <div className="prova-topo">
        <button className="btn-voltar" onClick={() => ir("/")} aria-label="Sair (o simulado fica salvo)" title="Sair (o simulado fica salvo)">✕</button>
        <div className="prova-info">
          <strong>{prova.modo === "treino" ? "Treino" : "Simulado"} · {banca.nome}</strong>
          <small>{respondidas}/{n} respondidas</small>
        </div>
        {restante !== null && (
          <div className={`relogio ${restante < 300 ? "alerta" : ""}`} aria-label="Tempo restante">⏱ {relogio(restante)}</div>
        )}
        <button className="btn btn-pri btn-mini" onClick={() => finalizar(false)}>Finalizar</button>
      </div>
      <div className="barra fina"><div className="barra-fill" style={{ width: `${(respondidas / n) * 100}%` }} /></div>

      <div className="q-num">
        <span>{prova.formato === "ce" ? "Item" : "Questão"} {prova.atual + 1} de {n}</span>
        <button className={`btn-marcar ${marcada ? "on" : ""}`} onClick={() => setProva((p) => ({ ...p, marcadas: { ...p.marcadas, [item.uid]: !marcada } }))} aria-pressed={marcada}>
          {marcada ? "★ Marcada" : "☆ Revisar depois"}
        </button>
      </div>

      <div className="card questao">
        <Rotulo item={item} />
        <Enunciado item={item} />

        {item.tipo === "ce" ? (
          <div className="ce-botoes">
            <button className={`btn-ce certo ${resp === true ? "on" : ""}`} onClick={() => responder(true)} disabled={travado && resp !== true} aria-pressed={resp === true}>
              ✓ Certo
            </button>
            <button className={`btn-ce errado ${resp === false ? "on" : ""}`} onClick={() => responder(false)} disabled={travado && resp !== false} aria-pressed={resp === false}>
              ✗ Errado
            </button>
          </div>
        ) : (
          <div className="alternativas" role="radiogroup">
            {item.alternativas.map((a, i) => {
              let classe = resp === i ? "on" : "";
              if (travado) classe += i === item.correta ? " correta" : resp === i ? " errada" : "";
              return (
                <button key={i} role="radio" aria-checked={resp === i} className={`alt ${classe}`} onClick={() => responder(i)} disabled={travado}>
                  <span className="alt-letra">{LETRAS[i]}</span>
                  <span className="alt-texto">{a}</span>
                </button>
              );
            })}
          </div>
        )}

        {!travado && resp !== undefined && (
          <p className="muted pequeno centro">Toque de novo na resposta marcada para deixar em branco.</p>
        )}
        {prova.formato === "ce" && prova.penalidade && resp === undefined && prova.modo === "prova" && (
          <p className="muted pequeno centro">Sem certeza? Deixe em branco: no Cebraspe, um erro anula um acerto.</p>
        )}
        {travado && <Correcao item={item} resposta={resp} />}
      </div>

      <div className="prova-nav">
        <button className="btn btn-sec" onClick={() => irPara(prova.atual - 1)} disabled={prova.atual === 0}>← Anterior</button>
        <button className="btn btn-sec" onClick={() => setMapa((m) => !m)} aria-expanded={mapa}>▦ {mapa ? "Fechar" : "Mapa"}</button>
        {prova.atual < n - 1 ? (
          <button className="btn btn-pri" onClick={() => irPara(prova.atual + 1)}>Próxima →</button>
        ) : (
          <button className="btn btn-pri" onClick={() => finalizar(false)}>Finalizar ✓</button>
        )}
      </div>

      {mapa && (
        <div className="mapa" aria-label="Mapa de questões">
          {prova.itens.map((it, i) => {
            const r = prova.respostas[it.uid];
            let c = r === undefined ? "" : "resp";
            if (prova.modo === "treino" && r !== undefined) c = (it.tipo === "ce" ? r === it.gabarito : r === it.correta) ? "ok" : "err";
            return (
              <button
                key={it.uid}
                className={`mapa-n ${c} ${i === prova.atual ? "atual" : ""} ${prova.marcadas?.[it.uid] ? "marcada" : ""}`}
                onClick={() => { irPara(i); setMapa(false); }}
                aria-label={`Ir para ${i + 1}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      )}
      <p className="muted pequeno centro dica-teclado">Atalhos: ← → navegar · {prova.formato === "ce" ? "C = Certo, E = Errado" : `A–${LETRAS[prova.nAlt - 1] || "E"} para marcar`}</p>
    </div>
  );
}
