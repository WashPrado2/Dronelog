import { useMemo, useState } from "react";
import { BellRing, CalendarPlus, Check, Minus, PenLine, Plus, RotateCcw } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { getDisciplina, getTopico } from "../data/disciplinas.js";
import { previsao, blocosPorDia, CONFIG_PADRAO } from "../lib/cronograma.js";
import { DIAS_SEMANA, dataDoDia } from "../lib/datas.js";
import { diasAte } from "../lib/plano.js";
import { gerarICS } from "../lib/ics.js";
import { ativarPush, baixarArquivo, desativarPush } from "../lib/api.js";
import { MARCA } from "../marca.js";
import { Bullet, Segmentado, Vazio, Voltar, ir } from "../componentes/ui.jsx";
import { SequenciaMeta } from "../componentes/Extras.jsx";

const NOME_ETAPA = { aula: "Aula", leitura: "Lei seca", questoes: "Questões" };
const IDX_ETAPA = { aula: 0, leitura: 1, questoes: 2 };

function Bloco({ b, feito, alternar }) {
  const disc = b.d ? getDisciplina(b.d) : null;
  const top = b.d ? getTopico(b.d, b.t) : null;
  const abrir = () => {
    if (b.tipo === "estudo") ir(`/topico/${b.d}/${b.t}?p=${IDX_ETAPA[b.etapa] ?? 0}`);
    else if (b.tipo === "revisao") ir("/revisoes");
    else ir("/simulado");
  };
  return (
    <li className={`bloco-item bloco-${b.tipo} ${feito ? "concluido" : ""}`} style={disc ? { "--cor": disc.cor } : undefined}>
      <button className="bloco-check" onClick={alternar} aria-pressed={feito} aria-label={feito ? "Marcar como não feito" : "Marcar como feito"}>
        {feito && <Check size={14} strokeWidth={3} />}
      </button>
      <button className="bloco-corpo" onClick={abrir}>
        {b.tipo === "estudo" && (
          <>
            <span className="bloco-linha"><Bullet d={b.d} /> {NOME_ETAPA[b.etapa]}</span>
            <strong>{top?.nome || b.topico}</strong>
          </>
        )}
        {b.tipo === "revisao" && (
          <>
            <span className="bloco-linha"><RotateCcw size={14} aria-hidden="true" /> Revisão</span>
            <strong>Revisões do dia (1, 7 e 30 dias)</strong>
          </>
        )}
        {b.tipo === "simulado" && (
          <>
            <span className="bloco-linha"><PenLine size={14} aria-hidden="true" /> Simulado</span>
            <strong>Prova curta no formato da banca</strong>
          </>
        )}
      </button>
      <span className="bloco-min">{b.minutos}′</span>
    </li>
  );
}

function Passo({ valor, onChange, rotulo }) {
  return (
    <span className="passo" role="group" aria-label={rotulo}>
      <button onClick={() => onChange(Math.max(0, valor - 0.5))} aria-label={`Diminuir ${rotulo}`}><Minus size={14} /></button>
      <strong>{String(valor).replace(".", ",")}h</strong>
      <button onClick={() => onChange(Math.min(12, valor + 0.5))} aria-label={`Aumentar ${rotulo}`}><Plus size={14} /></button>
    </span>
  );
}

function Lembretes() {
  const { lembrete, setLembrete, servidor, avisar, hoje, perfil, salvos } = useStore();
  const [enviando, setEnviando] = useState(false);
  const alternarDia = (id) =>
    setLembrete((l) => ({ ...l, dias: l.dias.includes(id) ? l.dias.filter((x) => x !== id) : [...l.dias, id] }));

  const calendario = () => {
    try {
      const dias = DIAS_SEMANA.filter((d) => lembrete.dias.includes(String(d.id))).map((d) => d.ics);
      const ics = gerarICS({
        titulo: `Estudar · ${MARCA.completo}`,
        descricao: `Meta de hoje: ${lembrete.meta} questões. Abra o app e siga o cronograma.`,
        hora: lembrete.hora,
        dias,
        inicioISO: hoje,
        duracaoMin: 50,
        url: typeof location !== "undefined" ? location.origin + location.pathname : undefined,
      });
      baixarArquivo("lembrete-estudos.ics", ics, "text/calendar");
      avisar("Abra o arquivo baixado para adicionar o lembrete ao calendário.");
    } catch (e) {
      avisar(e.message, "erro");
    }
  };

  const alternarPush = async () => {
    setEnviando(true);
    try {
      if (lembrete.push) {
        await desativarPush();
        setLembrete((l) => ({ ...l, push: false }));
        avisar("Notificações desativadas.");
      } else {
        await ativarPush(servidor.vapidPublica, lembrete.dias, { perfil, salvos });
        setLembrete((l) => ({ ...l, push: true }));
        avisar("Notificações ativadas. Por volta das 19h chegam o lembrete e os avisos de editais para a sua formação.");
      }
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="bloco-secao">
      <p className="rotulo">Lembretes</p>
      <h2 className="titulo-2">Meta e lembrete diário</h2>
      <div className="lembretes">
        <label className="campo-rotulo">
          Meta diária de questões
          <input id="meta-questoes" className="campo" type="number" min="5" max="300" step="5" value={lembrete.meta} onChange={(e) => setLembrete((l) => ({ ...l, meta: Math.max(5, Number(e.target.value) || 20) }))} />
        </label>
        <label className="campo-rotulo">
          Horário do lembrete
          <input id="hora-lembrete" className="campo" type="time" value={lembrete.hora} onChange={(e) => setLembrete((l) => ({ ...l, hora: e.target.value || "19:00" }))} />
        </label>
        <div className="campo-rotulo">
          Dias
          <div className="dias-toggle">
            {DIAS_SEMANA.map((d) => (
              <button key={d.id} className={`dia-toggle ${lembrete.dias.includes(String(d.id)) ? "on" : ""}`} onClick={() => alternarDia(String(d.id))} aria-pressed={lembrete.dias.includes(String(d.id))}>{d.curto}</button>
            ))}
          </div>
        </div>
        <div className="acoes">
          <button className="btn btn-pri" onClick={calendario}><CalendarPlus size={18} aria-hidden="true" /> Adicionar ao calendário</button>
          {servidor.push && (
            <button className="btn btn-sec" onClick={alternarPush} disabled={enviando}>
              <BellRing size={18} aria-hidden="true" /> {lembrete.push ? "Desativar notificações" : "Ativar notificações"}
            </button>
          )}
        </div>
        <p className="texto-3 pequeno">
          O lembrete de calendário funciona em qualquer celular e repete nos dias escolhidos.
          {servidor.push ? " As notificações chegam uma vez por dia, por volta das 19h (no iPhone, instale o app na tela de início)." : ""}
        </p>
      </div>
    </section>
  );
}

export default function Cronograma() {
  const { ativo, progresso, cronograma, setCronograma, refazerCronograma, semanaAtual, hoje, avisar } = useStore();
  const [editando, setEditando] = useState(false);
  const config = cronograma.config || CONFIG_PADRAO;

  const prev = useMemo(
    () => (ativo ? previsao({ concurso: ativo, progresso, config, diasAteProva: diasAte(ativo.dataProva) }) : null),
    [ativo, progresso, config]
  );

  if (!ativo) {
    return (
      <Vazio titulo="Escolha um destino primeiro" texto="O cronograma é montado com as matérias e os pesos do seu concurso.">
        <button className="btn btn-pri" onClick={() => ir("/concursos")}>Escolher concurso</button>
      </Vazio>
    );
  }

  const semana = cronograma.semana;
  const feitos = cronograma.feitos || {};
  const blocos = semana?.blocos || [];
  const concluidos = blocos.filter((b) => feitos[b.id]).length;
  const cap = blocosPorDia(config);
  const horasSemana = DIAS_SEMANA.reduce((s, d) => s + (config.horas?.[d.id] || 0), 0);
  const alternar = (id) => setCronograma((c) => ({ ...c, feitos: { ...c.feitos, [id]: !c.feitos?.[id] } }));
  const mudarHoras = (dia, v) => setCronograma((c) => ({ ...c, config: { ...config, horas: { ...config.horas, [dia]: v } } }));

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Cronograma</p>
        <h1 className="titulo-1">Sua semana</h1>
        <p className="lead">Blocos de {config.bloco} minutos, na proporção do peso de cada matéria, com revisões e uma prova curta.</p>
      </header>

      <SequenciaMeta />

      <section className="painel-quadro tres">
        <div><span className="partida-rot">Blocos</span><strong className="quadro-num">{concluidos}<small>/{blocos.length}</small></strong></div>
        <div><span className="partida-rot">Horas</span><strong className="quadro-num">{String(horasSemana).replace(".", ",")}<small>h</small></strong></div>
        <div><span className="partida-rot">Edital pronto em</span><strong className="quadro-num">{prev?.semanas ?? "—"}<small> sem.</small></strong></div>
      </section>
      {prev?.cabe === false && (
        <p className="aviso aviso-erro espaco-topo">
          No ritmo atual, faltam {prev.semanas} semanas para cobrir o edital, mas a prova é em {prev.semanasAteProva}. Aumente as horas ou foque nas matérias de maior peso.
        </p>
      )}
      {prev?.cabe === true && <p className="texto-2 pequeno espaco-topo">Nesse ritmo, você cobre todo o edital antes da prova ({prev.semanasAteProva} semanas).</p>}

      <div className="bloco-cab espaco-topo-g">
        <div>
          <p className="rotulo">Disponibilidade</p>
          <h2 className="titulo-2">Horas por dia</h2>
        </div>
        <button className="link botao-limpo" onClick={() => setEditando((v) => !v)}>{editando ? "Fechar" : "Ajustar"}</button>
      </div>
      {editando ? (
        <div className="disponibilidade">
          {DIAS_SEMANA.map((d) => (
            <div key={d.id} className="disp-linha">
              <span>{d.nome}</span>
              <Passo valor={config.horas?.[d.id] || 0} onChange={(v) => mudarHoras(d.id, v)} rotulo={`horas de ${d.nome}`} />
            </div>
          ))}
          <div className="disp-linha">
            <span>Duração do bloco</span>
            <Segmentado rotulo="Duração do bloco" valor={String(config.bloco)} onChange={(v) => setCronograma((c) => ({ ...c, config: { ...config, bloco: Number(v) } }))}
              opcoes={[{ id: "25", nome: "25 min" }, { id: "50", nome: "50 min" }, { id: "60", nome: "60 min" }]} />
          </div>
          <button className="btn btn-pri btn-largo" onClick={() => { refazerCronograma(config); setEditando(false); avisar("Cronograma refeito"); }}>Refazer a semana</button>
        </div>
      ) : (
        <p className="texto-2 pequeno">{DIAS_SEMANA.filter((d) => cap[d.id] > 0).map((d) => `${d.curto} ${String(config.horas[d.id]).replace(".", ",")}h`).join(" · ") || "Nenhuma hora definida."}</p>
      )}

      {blocos.length === 0 ? (
        <p className="aviso espaco-topo">Defina as horas de estudo para montar a semana.</p>
      ) : (
        <div className="semana">
          {DIAS_SEMANA.filter((d) => blocos.some((b) => b.dia === d.id)).map((d) => {
            const data = dataDoDia(semanaAtual, d.id);
            const doDia = blocos.filter((b) => b.dia === d.id);
            const ehHoje = data === hoje;
            return (
              <section key={d.id} className={`dia ${ehHoje ? "dia-hoje" : ""} ${data < hoje ? "passado" : ""}`}>
                <h3 className="dia-cab">
                  <span>{d.nome}</span>
                  <small>{data.split("-").reverse().slice(0, 2).join("/")}{ehHoje ? " · hoje" : ""}</small>
                  <small className="dia-conta">{doDia.filter((b) => feitos[b.id]).length}/{doDia.length}</small>
                </h3>
                <ol className="blocos">
                  {doDia.map((b) => <Bloco key={b.id} b={b} feito={!!feitos[b.id]} alternar={() => alternar(b.id)} />)}
                </ol>
              </section>
            );
          })}
        </div>
      )}

      <Lembretes />
    </div>
  );
}
