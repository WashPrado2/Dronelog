import { useMemo } from "react";
import { Check, RotateCcw } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { agenda } from "../lib/revisao.js";
import { montarSimulado } from "../lib/simulado.js";
import { Bullet, Link, Voltar, ir } from "../componentes/ui.jsx";

const NOMES_DIA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default function Revisoes() {
  const { revisoes, revisoesHoje, banco, ativo, setProva, revisarAssunto, hoje, avisar } = useStore();
  const questoes = useMemo(
    () => revisoesHoje.filter((r) => r.tipo === "q").map((r) => banco.find((q) => q.id === r.id)).filter(Boolean),
    [revisoesHoje, banco]
  );
  const assuntos = revisoesHoje.filter((r) => r.tipo === "t");
  const proximos = agenda(revisoes, hoje, 8);
  const maior = Math.max(1, ...proximos.map((p) => p.total));
  const totalFila = Object.keys(revisoes).length;

  const iniciar = () => {
    const contagem = {};
    for (const q of questoes) contagem[q.d] = (contagem[q.d] || 0) + 1;
    const concurso = { id: ativo?.id || "revisao", nome: "Revisão do dia", disciplinas: Object.entries(contagem).map(([id, q]) => ({ id, q })) };
    const p = montarSimulado({ concurso, bancaId: ativo?.banca || "cebraspe", total: questoes.length, disciplinas: Object.keys(contagem), banco: questoes, modo: "treino", cronometro: false });
    if (!p.itens.length) return avisar("Nenhuma questão de revisão disponível no formato da banca.", "erro");
    setProva({ ...p, revisao: true, concursoNome: "Revisão do dia" });
    ir("/prova");
  };

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Revisão espaçada</p>
        <h1 className="titulo-1">Revisões de hoje</h1>
        <p className="lead">Errou uma questão? Ela volta amanhã. Acertando, volta em 7 dias e depois em 30. Assuntos concluídos seguem a mesma escada.</p>
      </header>

      <section className="escada" aria-label="Como funciona">
        {["Errou", "1 dia", "7 dias", "30 dias", "Fixado"].map((e, i) => (
          <span key={e} className={`degrau d${i}`}>{e}</span>
        ))}
      </section>

      <section className="bloco">
        <p className="rotulo">Questões</p>
        <h2 className="titulo-2">{questoes.length ? `${questoes.length} ${questoes.length === 1 ? "questão" : "questões"} para revisar` : "Nenhuma questão para hoje"}</h2>
        {questoes.length > 0 ? (
          <>
            <div className="paradas">
              {Object.entries(questoes.reduce((m, q) => ({ ...m, [q.d]: (m[q.d] || 0) + 1 }), {})).map(([d, n]) => (
                <span key={d} className="parada"><Bullet d={d} /> <span>{getDisciplina(d)?.nome}</span> <small>{n}</small></span>
              ))}
            </div>
            <button className="btn btn-pri btn-largo espaco-topo" onClick={iniciar}><RotateCcw size={18} aria-hidden="true" /> Revisar agora</button>
          </>
        ) : (
          <p className="texto-2">{totalFila ? "Tudo em dia. As próximas revisões aparecem abaixo." : "Quando você errar uma questão numa prova ou nos cartões, ela entra aqui."}</p>
        )}
      </section>

      {assuntos.length > 0 && (
        <section className="bloco">
          <p className="rotulo">Assuntos</p>
          <h2 className="titulo-2">Estações para revisar</h2>
          <ul className="lista-revisao">
            {assuntos.map((a) => {
              const top = getTopico(a.d, a.t);
              if (!top) return null;
              return (
                <li key={a.chave}>
                  <Link para={`/topico/${a.d}/${a.t}`} className="parada"><Bullet d={a.d} /> <span>{top.nome}</span></Link>
                  <button className="btn-p" onClick={() => { revisarAssunto(a.d, a.t); avisar("Revisão registrada"); }}><Check size={14} aria-hidden="true" /> Revisei</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="bloco">
        <p className="rotulo">Agenda</p>
        <h2 className="titulo-2">Próximos dias</h2>
        <div className="agenda" role="img" aria-label="Revisões previstas nos próximos dias">
          {proximos.map((p, i) => {
            const d = new Date(p.dia + "T12:00:00");
            return (
              <div key={p.dia} className="agenda-dia">
                <span className="agenda-num">{p.total}</span>
                <span className="agenda-barra"><i style={{ height: `${(p.total / maior) * 100}%` }} /></span>
                <span className="agenda-rot">{i === 0 ? "hoje" : NOMES_DIA[d.getDay()]}</span>
              </div>
            );
          })}
        </div>
        <p className="texto-3 pequeno">{totalFila} {totalFila === 1 ? "item" : "itens"} na escada de revisão.</p>
      </section>
    </div>
  );
}
