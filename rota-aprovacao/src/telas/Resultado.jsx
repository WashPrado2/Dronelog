import { useMemo, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { Barra, Cabecalho, Link, Secao, Segmentado, Vazio, ir, pct, corAcerto, formatarData, formatarDuracao } from "../componentes/ui.jsx";
import { Correcao, Enunciado, Rotulo } from "../componentes/Questao.jsx";

function mensagem(p) {
  if (p >= 80) return { titulo: "Excelente! 🏆", texto: "Ritmo de aprovação. Mantenha a revisão dos pontos que errou." };
  if (p >= 60) return { titulo: "Bom resultado! 💪", texto: "Você está no caminho. Reforce os tópicos abaixo para subir a nota." };
  return { titulo: "Vamos reforçar 📚", texto: "Normal no começo. Estude os tópicos indicados e refaça o simulado." };
}

export default function Resultado({ id }) {
  const { historico } = useStore();
  const r = historico.find((h) => h.id === id);
  const [filtro, setFiltro] = useState("erradas");

  const topicosErro = useMemo(() => {
    if (!r) return [];
    return Object.entries(r.porTopico)
      .filter(([, v]) => v.e + v.b > 0)
      .map(([k, v]) => {
        const [d, t] = k.split(".");
        return { d, t, v, disc: getDisciplina(d), top: getTopico(d, t) };
      })
      .filter((x) => x.top)
      .sort((a, b) => b.v.e + b.v.b - (a.v.e + a.v.b));
  }, [r]);

  if (!r) {
    return (
      <Vazio icone="🔍" titulo="Resultado não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/desempenho")}>Ver histórico</button>
      </Vazio>
    );
  }

  const banca = getBanca(r.banca);
  const m = mensagem(r.percentual);
  const itens = r.itens.filter((i) => (filtro === "todas" ? true : filtro === "erradas" ? i.resultado === false : i.resultado === null));

  return (
    <div>
      <Cabecalho titulo="Resultado" sub={`${r.concursoNome} · ${formatarData(r.data)}`} voltar="/simulado" />

      <div className="card card-destaque centro">
        <div className="placar" style={{ color: corAcerto(r.percentual / 100) }}>
          {r.penalidade ? r.nota : r.certas}
          <small>/{r.total}</small>
        </div>
        <div className="muted">{r.penalidade ? "Nota líquida (certas − erradas)" : `Acertos · ${r.percentual}%`}</div>
        <h2 className="espaco-topo">{m.titulo}</h2>
        <p className="muted">{m.texto}</p>
        <div className="placar-linha">
          <span className="chip chip-ok">✓ {r.certas} certas</span>
          <span className="chip chip-err">✗ {r.erradas} erradas</span>
          <span className="chip">○ {r.brancos} em branco</span>
        </div>
        <p className="muted pequeno">
          {banca.nome} · {r.formato === "ce" ? "Certo/Errado" : "Múltipla escolha"} · tempo {formatarDuracao(r.duracaoSeg)}
        </p>
      </div>

      <Secao titulo="Por matéria" icone="📊">
        <div className="lista">
          {Object.entries(r.porDisciplina).map(([d, v]) => {
            const disc = getDisciplina(d);
            const a = v.total ? v.c / v.total : 0;
            return (
              <div key={d} className="item-lista item-col">
                <div className="linha-resumo">
                  <span><span aria-hidden="true">{disc?.icone}</span> <strong>{disc?.nome || d}</strong></span>
                  <small style={{ color: corAcerto(a) }}>{v.c}/{v.total} · {pct(a)}</small>
                </div>
                <Barra valor={a} cor={corAcerto(a)} rotulo={`Acerto em ${disc?.nome}`} />
              </div>
            );
          })}
        </div>
      </Secao>

      {topicosErro.length > 0 && (
        <Secao titulo="Estude agora" icone="🎯">
          <p className="muted">Tópicos em que você errou ou deixou em branco — com vídeos e leituras prontos:</p>
          <div className="lista">
            {topicosErro.slice(0, 8).map((x) => (
              <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="item-lista">
                <span className="item-ic" aria-hidden="true">{x.disc.icone}</span>
                <span className="item-txt">
                  <strong>{x.top.nome}</strong>
                  <small>{x.disc.nome} · {x.v.e} erro(s), {x.v.b} em branco</small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </Secao>
      )}

      <Secao titulo="Gabarito comentado" icone="💬">
        <Segmentado
          rotulo="Filtrar gabarito"
          valor={filtro}
          onChange={setFiltro}
          opcoes={[{ id: "erradas", nome: `Erradas (${r.erradas})` }, { id: "brancos", nome: `Em branco (${r.brancos})` }, { id: "todas", nome: `Todas (${r.total})` }]}
        />
        <div className="gabarito">
          {itens.map((i) => (
            <div key={i.uid} className="card questao">
              <div className="q-num"><span>#{r.itens.indexOf(i) + 1}</span></div>
              <Rotulo item={i} />
              <Enunciado item={i} />
              {i.tipo === "me" && (
                <ol className="alts-resumo" type="A">
                  {i.alternativas.map((a, k) => (
                    <li key={k} className={k === i.correta ? "correta" : k === i.resposta ? "errada" : ""}>{a}</li>
                  ))}
                </ol>
              )}
              <Correcao item={i} resposta={i.resposta} />
            </div>
          ))}
          {!itens.length && <p className="muted centro">Nada aqui. 🎉</p>}
        </div>
      </Secao>

      <div className="acoes">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Novo simulado</button>
        <button className="btn btn-sec" onClick={() => ir("/")}>Início</button>
      </div>
    </div>
  );
}
