import { useState } from "react";
import { Bell, Flame, X } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { sequencia, metaDoDia, ultimosDias } from "../lib/atividade.js";
import { Link, Externo } from "./ui.jsx";

/** Sequência de dias e meta diária de questões. */
export function SequenciaMeta() {
  const { atividade, lembrete, hoje } = useStore();
  const seq = sequencia(atividade, hoje);
  const meta = metaDoDia(atividade, lembrete.meta, hoje);
  return (
    <Link para="/cronograma" className={`sequencia ${seq.hojeFeito ? "viva" : ""}`} aria-label={`Sequência de ${seq.dias} dias. Meta de hoje: ${meta.feito} de ${meta.alvo} questões.`}>
      <span className="sequencia-fogo" aria-hidden="true"><Flame size={22} strokeWidth={2.2} /></span>
      <span className="sequencia-txt">
        <strong>{seq.dias} {seq.dias === 1 ? "dia seguido" : "dias seguidos"}</strong>
        <small>{seq.hojeFeito ? "Você já estudou hoje" : seq.dias ? "Estude hoje para não perder a sequência" : "Comece sua sequência hoje"}</small>
      </span>
      <span className="sequencia-meta">
        <span className="sequencia-meta-num">{meta.feito}<small>/{meta.alvo}</small></span>
        <span className="sequencia-barra"><i style={{ width: `${meta.pct * 100}%` }} /></span>
        <small>questões hoje</small>
      </span>
    </Link>
  );
}

/** Calendário de atividade das últimas semanas. */
export function CalendarioAtividade({ semanas = 12 }) {
  const { atividade, hoje } = useStore();
  const dias = ultimosDias(atividade, semanas * 7, hoje);
  const nivel = (t) => (t === 0 ? 0 : t < 5 ? 1 : t < 20 ? 2 : t < 40 ? 3 : 4);
  return (
    <div className="calendario" role="img" aria-label={`Atividade nas últimas ${semanas} semanas`}>
      {dias.map((d) => <i key={d.dia} className={`n${nivel(d.total)}`} title={`${d.dia.split("-").reverse().join("/")}: ${d.questoes} questões`} />)}
    </div>
  );
}

/** Aviso de consentimento para estatísticas anônimas de uso. */
export function Consentimento() {
  const { validacao, setValidacao } = useStore();
  if (validacao.consentimento !== null && validacao.consentimento !== undefined) return null;
  const decidir = (v) => setValidacao((x) => ({ ...x, consentimento: v }));
  return (
    <div className="consentimento" role="region" aria-label="Estatísticas de uso">
      <p>
        <strong>Ajude a melhorar o app.</strong> Podemos registrar estatísticas anônimas de uso (dias de estudo, quantidade de questões, concurso escolhido)? Nada de nome ou e-mail.
      </p>
      <div className="acoes-mini">
        <button className="btn-p" onClick={() => decidir(true)}>Permitir</button>
        <button className="btn-p btn-p-sec" onClick={() => decidir(false)}>Agora não</button>
      </div>
    </div>
  );
}

/** Pesquisa de satisfação (NPS). */
export function PesquisaNps({ forcar = false, aoTerminar }) {
  const { validacao, setValidacao, registrar, historico, ativo, avisar } = useStore();
  const [nota, setNota] = useState(null);
  const [comentario, setComentario] = useState("");
  const recente = validacao.npsEm && Date.now() - new Date(validacao.npsEm).getTime() < 30 * 86400000;
  if (!forcar && (historico.length < 3 || recente)) return null;

  const enviar = (e) => {
    e.preventDefault();
    if (nota === null) return;
    registrar("nps", { nota, comentario: comentario.trim(), concurso: ativo?.id || "", anonimo: validacao.anonimo });
    setValidacao((v) => ({ ...v, npsEm: new Date().toISOString() }));
    avisar("Obrigado pela opinião!");
    aoTerminar?.();
  };
  const adiar = () => setValidacao((v) => ({ ...v, npsEm: new Date().toISOString() }));

  return (
    <form className="nps" onSubmit={enviar}>
      <p className="nps-pergunta">De 0 a 10, quanto você recomendaria o app a um amigo que estuda para concurso?</p>
      <div className="nps-notas" role="radiogroup" aria-label="Nota de 0 a 10">
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={nota === i} className={`nps-n ${nota === i ? "on" : ""}`} onClick={() => setNota(i)}>{i}</button>
        ))}
      </div>
      {nota !== null && (
        <label className="campo-rotulo">
          {nota >= 9 ? "O que você mais gosta?" : "O que faria você dar uma nota maior?"}
          <textarea id="nps-comentario" className="campo area" rows={3} maxLength={600} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        </label>
      )}
      <div className="acoes-mini">
        <button className="btn-p" type="submit" disabled={nota === null}>Enviar</button>
        {!forcar && <button className="btn-p btn-p-sec" type="button" onClick={adiar}>Agora não</button>}
      </div>
    </form>
  );
}

/** Quadro de avisos: editais novos para a formação, inscrições acabando, prova chegando. */
export function QuadroAlertas() {
  const { alertas, dispensarAlerta } = useStore();
  if (!alertas.length) return null;
  return (
    <section className="alertas" aria-label="Avisos">
      <p className="rotulo"><Bell size={12} aria-hidden="true" /> Avisos para você</p>
      <ul>
        {alertas.map((a) => (
          <li key={a.id} className={`alerta alerta-${a.tipo}`}>
            {a.externo ? (
              <Externo href={a.url} className="alerta-corpo"><strong>{a.titulo}</strong><small>{a.texto}</small></Externo>
            ) : (
              <a href={a.url} className="alerta-corpo"><strong>{a.titulo}</strong><small>{a.texto}</small></a>
            )}
            <button className="alerta-fechar" onClick={() => dispensarAlerta(a.id)} aria-label="Dispensar aviso por hoje"><X size={14} /></button>
          </li>
        ))}
      </ul>
    </section>
  );
}
