import { useMemo, useState } from "react";
import { useStore } from "../lib/store.jsx";
import { getBanca } from "../data/bancas.js";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { Bullet, Link, Segmentado, Vazio, Voltar, ir, pct, corAcerto, formatarData, formatarDuracao } from "../componentes/ui.jsx";
import { Correcao, Enunciado, LETRAS, Rotulo } from "../componentes/Questao.jsx";
import { RankingSemanal } from "../componentes/Ranking.jsx";

function veredito(p) {
  if (p >= 80) return { carimbo: "Excelente", classe: "c-ok", texto: "Ritmo de aprovação. Revise o que errou para não perder essa nota." };
  if (p >= 60) return { carimbo: "No caminho", classe: "c-alerta", texto: "Bom resultado. Faça as baldeações abaixo para subir a nota." };
  return { carimbo: "Reforçar", classe: "c-erro", texto: "Normal no começo. Estude as estações indicadas e refaça a prova." };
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
        return { d, t, v, top: getTopico(d, t) };
      })
      .filter((x) => x.top)
      .sort((a, b) => b.v.e + b.v.b - (a.v.e + a.v.b));
  }, [r]);

  if (!r) {
    return (
      <Vazio titulo="Resultado não encontrado">
        <button className="btn btn-pri" onClick={() => ir("/desempenho")}>Ver evolução</button>
      </Vazio>
    );
  }

  const banca = getBanca(r.banca);
  const v = veredito(r.percentual);
  const itens = r.itens.filter((i) => (filtro === "todas" ? true : filtro === "erradas" ? i.resultado === false : i.resultado === null));

  return (
    <div>
      <Voltar para="/simulado" rotulo="Provas" />
      <article className="boletim">
        <header className="boletim-cab">
          <span>{banca.nome}</span>
          <span>Resultado da prova · {formatarData(r.data)}</span>
        </header>
        <p className="boletim-concurso">{r.concursoNome}</p>
        <div className="boletim-centro">
          <div className="boletim-nota" style={{ color: corAcerto(r.percentual / 100) }}>
            {r.penalidade ? r.nota : r.certas}
            <small>/{r.total}</small>
          </div>
          <span className={`carimbo ${v.classe}`}>{v.carimbo}</span>
        </div>
        <p className="boletim-sub">{r.penalidade ? "Nota líquida: certas menos erradas" : `${r.percentual}% de acerto`} · {r.modo === "treino" ? "treino" : "prova"} · {formatarDuracao(r.duracaoSeg)}</p>
        <p className="boletim-texto">{v.texto}</p>
        <dl className="boletim-contagem">
          <div><dt>Certas</dt><dd className="cor-certo">{r.certas}</dd></div>
          <div><dt>Erradas</dt><dd className="cor-erro">{r.erradas}</dd></div>
          <div><dt>Em branco</dt><dd>{r.brancos}</dd></div>
        </dl>

        <div className="boletim-linhas">
          {Object.entries(r.porDisciplina).map(([d, s]) => {
            const disc = getDisciplina(d);
            const a = s.total ? s.c / s.total : 0;
            return (
              <div key={d} className="boletim-linha">
                <Bullet d={d} />
                <span className="boletim-linha-nome">{disc?.nome || d}</span>
                <span className="boletim-linha-barra" aria-hidden="true"><i style={{ width: `${a * 100}%`, background: disc?.cor }} /></span>
                <span className="boletim-linha-num" style={{ color: corAcerto(a) }}>{s.c}/{s.total}</span>
              </div>
            );
          })}
        </div>
      </article>

      {r.semanal && (
        <section className="bloco">
          <p className="rotulo">Simulado da semana</p>
          <h2 className="titulo-2">Ranking</h2>
          <RankingSemanal resultado={r} />
        </section>
      )}

      {topicosErro.length > 0 && (
        <section className="bloco">
          <p className="rotulo">Baldeações sugeridas</p>
          <h2 className="titulo-2">Estações para revisar</h2>
          <div className="paradas">
            {topicosErro.slice(0, 10).map((x) => (
              <Link key={`${x.d}.${x.t}`} para={`/topico/${x.d}/${x.t}`} className="parada">
                <Bullet d={x.d} /> <span>{x.top.nome}</span> <small>{x.v.e + x.v.b}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="bloco">
        <p className="rotulo">Correção</p>
        <h2 className="titulo-2">Gabarito comentado</h2>
        <Segmentado rotulo="Filtrar gabarito" valor={filtro} onChange={setFiltro}
          opcoes={[{ id: "erradas", nome: `Erradas · ${r.erradas}` }, { id: "brancos", nome: `Em branco · ${r.brancos}` }, { id: "todas", nome: `Todas · ${r.total}` }]} />
        <div className="gabarito">
          {itens.map((i) => (
            <article key={i.uid} className="caderno caderno-compacto">
              <div className="caderno-cab"><span className="caderno-num"><strong>{String(r.itens.indexOf(i) + 1).padStart(2, "0")}</strong><span>{i.tipo === "ce" ? "item" : "questão"}</span></span></div>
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
      </section>

      <div className="acoes espaco-topo-g">
        <button className="btn btn-pri" onClick={() => ir("/simulado")}>Nova prova</button>
        <button className="btn btn-sec" onClick={() => ir("/")}>Voltar ao mapa</button>
      </div>
    </div>
  );
}
