import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { Aba, Barra, Link, Secao, Segmentado, Topo, Vazio, ir, pct, corAcerto, formatarData, formatarDuracao } from "../componentes/ui.jsx";
import { Correcao, Enunciado, LETRAS, Rotulo } from "../componentes/Questao.jsx";

function veredito(p) {
  if (p >= 80) return { carimbo: "Excelente", classe: "carimbo-ok", texto: "Ritmo de aprovação. Revise os pontos que errou para não perder essa nota." };
  if (p >= 60) return { carimbo: "No caminho", classe: "carimbo-alerta", texto: "Bom resultado. Reforce os assuntos abaixo para subir a nota." };
  return { carimbo: "Reforçar", classe: "carimbo-erro", texto: "Normal no começo. Estude os assuntos indicados e refaça a prova." };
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
      <Vazio titulo="Resultado não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/desempenho")}>Ver histórico</button>
      </Vazio>
    );
  }

  const banca = getBanca(r.banca);
  const v = veredito(r.percentual);
  const itens = r.itens.filter((i) => (filtro === "todas" ? true : filtro === "erradas" ? i.resultado === false : i.resultado === null));

  return (
    <div>
      <Topo sobre={`Boletim · ${formatarData(r.data)}`} titulo="Resultado" sub={r.concursoNome} voltar="/simulado" />

      <section className="boletim-grande">
        <div className="boletim-placar">
          <span className="placar" style={{ color: corAcerto(r.percentual / 100) }}>
            {r.penalidade ? r.nota : r.certas}<small>/{r.total}</small>
          </span>
          <span className="texto-2 pequeno">{r.penalidade ? "Nota líquida (certas − erradas)" : `${r.percentual}% de acerto`}</span>
        </div>
        <span className={`carimbo ${v.classe}`} aria-label={`Avaliação: ${v.carimbo}`}>{v.carimbo}</span>
        <p className="boletim-texto">{v.texto}</p>
        <dl className="contagem">
          <div><dt>Certas</dt><dd className="cor-certo">{r.certas}</dd></div>
          <div><dt>Erradas</dt><dd className="cor-erro">{r.erradas}</dd></div>
          <div><dt>Em branco</dt><dd>{r.brancos}</dd></div>
          <div><dt>Tempo</dt><dd>{formatarDuracao(r.duracaoSeg)}</dd></div>
        </dl>
        <p className="texto-3 pequeno">{banca.nome} · {r.formato === "ce" ? "Certo/Errado" : "múltipla escolha"} · {r.modo === "treino" ? "treino" : "prova"}</p>
      </section>

      <Secao sobre="Desempenho" titulo="Por matéria">
        <ul className="indice">
          {Object.entries(r.porDisciplina).map(([d, s]) => {
            const disc = getDisciplina(d);
            const a = s.total ? s.c / s.total : 0;
            return (
              <li key={d} className="indice-linha estatica">
                <Aba d={d} />
                <span className="indice-nome">
                  <strong>{disc?.nome || d}</strong>
                  <Barra valor={a} cor={corAcerto(a)} rotulo={`Acerto em ${disc?.nome}`} />
                </span>
                <span className="indice-num">
                  <strong style={{ color: corAcerto(a) }}>{pct(a)}</strong>
                  <small>{s.c} de {s.total}</small>
                </span>
              </li>
            );
          })}
        </ul>
      </Secao>

      {topicosErro.length > 0 && (
        <Secao sobre="Próximo passo" titulo="Estude agora">
          <p className="texto-2 pequeno">Assuntos em que você errou ou deixou em branco, com aula e lei prontas:</p>
          <ul className="lista-linhas">
            {topicosErro.slice(0, 8).map((x) => (
              <li key={`${x.d}.${x.t}`}>
                <Link para={`/topico/${x.d}/${x.t}`} className="linha">
                  <Aba d={x.d} />
                  <span className="linha-txt">
                    <strong>{x.top.nome}</strong>
                    <small>{x.disc.nome} · {x.v.e} erro(s), {x.v.b} em branco</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="linha-seta" />
                </Link>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <Secao sobre="Correção" titulo="Gabarito comentado">
        <Segmentado rotulo="Filtrar gabarito" valor={filtro} onChange={setFiltro}
          opcoes={[{ id: "erradas", nome: `Erradas · ${r.erradas}` }, { id: "brancos", nome: `Em branco · ${r.brancos}` }, { id: "todas", nome: `Todas · ${r.total}` }]} />
        <div className="gabarito">
          {itens.map((i) => (
            <article key={i.uid} className="caderno caderno-compacto">
              <div className="caderno-cab">
                <span className="caderno-num"><span className="caderno-num-rot">{i.tipo === "ce" ? "Item" : "Questão"}</span><strong>{String(r.itens.indexOf(i) + 1).padStart(2, "0")}</strong></span>
              </div>
              <Rotulo item={i} />
              <Enunciado item={i} />
              {i.tipo === "me" && (
                <ol className="alternativas-resumo">
                  {i.alternativas.map((a, k) => (
                    <li key={k} className={k === i.correta ? "correta" : k === i.resposta ? "errada" : ""}>
                      <i className="bol">{LETRAS[k]}</i> <span>{a}</span>
                    </li>
                  ))}
                </ol>
              )}
              <Correcao item={i} resposta={i.resposta} />
            </article>
          ))}
          {!itens.length && <p className="texto-2 centro">Nada por aqui.</p>}
        </div>
      </Secao>

      <div className="acoes espaco-topo-g">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Nova prova</button>
        <button className="btn btn-claro" onClick={() => ir("/")}>Início</button>
      </div>
    </div>
  );
}
