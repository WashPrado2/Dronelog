import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, X } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { corrigir } from "../lib/simulado.js";
import { Modal, Vazio, ir } from "../componentes/ui.jsx";
import { Correcao, Enunciado, LETRAS, Rotulo } from "../componentes/Questao.jsx";

function relogio(seg) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function n2(i) {
  return String(i).padStart(2, "0");
}

/** Cartão-resposta: grade com as bolinhas de cada questão, impressa como na prova real. */
function CartaoResposta({ prova, irPara, fechar }) {
  const opcoes = prova.formato === "ce" ? ["C", "E"] : LETRAS.slice(0, prova.nAlt);
  return (
    <div className="cartao">
      <div className="cartao-legenda">
        <span><i className="bol cheia" /> marcada</span>
        <span><i className="bol" /> em branco</span>
        <span><Bookmark size={12} aria-hidden="true" /> revisar</span>
      </div>
      <div className="cartao-grade">
        {prova.itens.map((it, i) => {
          const r = prova.respostas[it.uid];
          let estado = "";
          if (prova.modo === "treino" && r !== undefined) estado = (it.tipo === "ce" ? r === it.gabarito : r === it.correta) ? "ok" : "err";
          return (
            <button key={it.uid} className={`cartao-linha ${i === prova.atual ? "atual" : ""} ${estado}`} onClick={() => { irPara(i); fechar(); }} aria-label={`Ir para ${i + 1}${r === undefined ? ", em branco" : ""}`}>
              <span className="cartao-n">{n2(i + 1)}</span>
              <span className="cartao-bolas">
                {opcoes.map((o, k) => {
                  const cheia = it.tipo === "ce" ? (o === "C" ? r === true : r === false) : r === k;
                  return <i key={o} className={`bol ${cheia ? "cheia" : ""}`}>{o}</i>;
                })}
              </span>
              {prova.marcadas?.[it.uid] && <Bookmark size={12} className="cartao-marca" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Prova() {
  const { prova, setProva, salvarResultado, avisar, confirmar } = useStore();
  const [cartao, setCartao] = useState(false);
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
          titulo: "Entregar a prova?",
          texto: brancos ? `Você deixou ${brancos} ${brancos === 1 ? "questão" : "questões"} em branco.` : "Você respondeu todas as questões.",
          botao: "Entregar e ver resultado",
        });
        if (!ok) return;
      }
      const r = corrigir(prova);
      salvarResultado(r);
      setProva(null);
      if (porTempo) avisar("Tempo esgotado. A prova foi entregue.");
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

  const irPara = useCallback((i) => setProva((p) => ({ ...p, atual: Math.max(0, Math.min(p.itens.length - 1, i)) })), [setProva]);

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
      <Vazio titulo="Nenhum caderno aberto">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Montar prova</button>
      </Vazio>
    );
  }

  const banca = getBanca(prova.banca);
  const respondidas = Object.keys(prova.respostas).length;
  const n = prova.itens.length;
  const marcada = !!prova.marcadas?.[item.uid];
  const ultima = prova.atual === n - 1;

  return (
    <div className="prova">
      <header className="prova-cab">
        <button className="btn-x" onClick={() => ir("/")} aria-label="Sair (o caderno fica salvo)" title="Sair (o caderno fica salvo)">
          <X size={18} />
        </button>
        <div className="prova-id">
          <strong>{banca.nome}</strong>
          <span>{prova.concursoNome}</span>
        </div>
        {restante !== null && <span className={`relogio ${restante < 300 ? "alerta" : ""}`} aria-label="Tempo restante">{relogio(restante)}</span>}
        <button className="btn-p" onClick={() => finalizar(false)}>Entregar</button>
      </header>
      <div className="prova-regua" aria-hidden="true">
        {prova.itens.map((it, i) => (
          <i key={it.uid} className={`${prova.respostas[it.uid] !== undefined ? "r" : ""} ${i === prova.atual ? "a" : ""}`} />
        ))}
      </div>

      <article className="caderno">
        <div className="caderno-cab">
          <span className="caderno-num">
            <strong>{n2(prova.atual + 1)}</strong>
            <span>{prova.formato === "ce" ? "item" : "questão"} de {n2(n)} · {respondidas} respondidas</span>
          </span>
          <button className={`btn-marcar ${marcada ? "on" : ""}`} aria-pressed={marcada} onClick={() => setProva((p) => ({ ...p, marcadas: { ...p.marcadas, [item.uid]: !marcada } }))}>
            {marcada ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
            {marcada ? "Marcada" : "Revisar"}
          </button>
        </div>
        <Rotulo item={item} />
        <Enunciado item={item} />

        {item.tipo === "ce" ? (
          <div className="resposta-ce" role="radiogroup" aria-label="Julgue o item">
            {[{ v: true, l: "C", t: "Certo" }, { v: false, l: "E", t: "Errado" }].map((o) => {
              let classe = resp === o.v ? "on" : "";
              if (travado) classe += o.v === item.gabarito ? " correta" : resp === o.v ? " errada" : "";
              return (
                <button key={o.l} role="radio" aria-checked={resp === o.v} className={`opcao-ce ${classe}`} onClick={() => responder(o.v)} disabled={travado}>
                  <i className="bol grande">{o.l}</i>
                  <span>{o.t}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="alternativas" role="radiogroup" aria-label="Alternativas">
            {item.alternativas.map((a, i) => {
              let classe = resp === i ? "on" : "";
              if (travado) classe += i === item.correta ? " correta" : resp === i ? " errada" : "";
              return (
                <button key={i} role="radio" aria-checked={resp === i} className={`alternativa ${classe}`} onClick={() => responder(i)} disabled={travado}>
                  <i className="bol">{LETRAS[i]}</i>
                  <span className="alternativa-texto">{a}</span>
                </button>
              );
            })}
          </div>
        )}

        {!travado && resp !== undefined && <p className="texto-3 pequeno centro">Toque de novo na resposta marcada para deixar em branco.</p>}
        {prova.formato === "ce" && prova.penalidade && resp === undefined && prova.modo === "prova" && (
          <p className="texto-3 pequeno centro">Sem certeza? Deixe em branco: na {banca.nome}, um erro anula um acerto.</p>
        )}
        {travado && <Correcao item={item} resposta={resp} />}
      </article>

      <nav className="prova-nav" aria-label="Navegação da prova">
        <button className="btn btn-sec" onClick={() => irPara(prova.atual - 1)} disabled={prova.atual === 0} aria-label="Anterior">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <button className="btn btn-sec" onClick={() => setCartao(true)}>Cartão-resposta</button>
        {ultima ? (
          <button className="btn btn-pri" onClick={() => finalizar(false)}>Entregar</button>
        ) : (
          <button className="btn btn-pri" onClick={() => irPara(prova.atual + 1)} aria-label="Próxima">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}
      </nav>
      <p className="texto-3 pequeno centro dica-teclado">Teclado: ← → navegar · {prova.formato === "ce" ? "C = Certo, E = Errado" : `A–${LETRAS[prova.nAlt - 1] || "E"} para marcar`}</p>

      <Modal aberto={cartao} onFechar={() => setCartao(false)} titulo={`Cartão-resposta · ${respondidas}/${n}`}>
        <CartaoResposta prova={prova} irPara={irPara} fechar={() => setCartao(false)} />
        <button className="btn btn-pri btn-largo espaco-topo" onClick={() => { setCartao(false); finalizar(false); }}>Entregar a prova</button>
      </Modal>
    </div>
  );
}
