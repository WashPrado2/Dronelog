import { useEffect, useRef } from "react";
import { getDisciplina, nomeCurto, textoSobre } from "../data/disciplinas.js";
import { progressoTopico } from "../lib/plano.js";
import { taxaAcerto } from "../lib/simulado.js";

const ROW = 118;
const TOPO = 108;
const X0 = 88;
const GAP = 66;

/**
 * Mapa do metrô do edital: cada matéria é uma linha horizontal, cada assunto uma estação,
 * e todas as linhas terminam no terminal "PROVA". A espessura da linha mostra o peso da matéria.
 */
export default function MapaRota({ concurso, progresso, stats, proximo, onEstacao, rotuloTerminal }) {
  const rolagem = useRef(null);
  const linhas = [...concurso.disciplinas]
    .sort((a, b) => b.q - a.q)
    .map((cd) => ({ cd, disc: getDisciplina(cd.id) }))
    .filter((x) => x.disc);
  const maxQ = Math.max(...linhas.map((l) => l.cd.q), 1);
  const maxT = Math.max(...linhas.map((l) => l.disc.topicos.length), 1);
  const xT = X0 + 34 + (maxT - 1) * GAP + 64;
  const W = xT + 70;
  const H = TOPO + (linhas.length - 1) * ROW + 70;
  const yIni = TOPO - 30;
  const yFim = TOPO + (linhas.length - 1) * ROW + 30;

  // rola o mapa até a próxima estação recomendada
  useEffect(() => {
    if (!proximo || !rolagem.current) return;
    const l = linhas.find((x) => x.cd.id === proximo.d);
    if (!l) return;
    const j = l.disc.topicos.findIndex((t) => t.id === proximo.t);
    rolagem.current.scrollLeft = Math.max(0, X0 + 34 + j * GAP - 120);
  }, [proximo?.d, proximo?.t]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mapa-rolagem" ref={rolagem}>
      <svg className="mapa" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Mapa da rota: matérias e assuntos até a prova">
        {/* terminal */}
        <text x={xT} y={yIni - 14} className="mapa-terminal-rot" textAnchor="middle">PROVA</text>
        {rotuloTerminal && <text x={xT} y={yFim + 26} className="mapa-terminal-sub" textAnchor="middle">{rotuloTerminal}</text>}

        {linhas.map((l, i) => {
          const y = TOPO + i * ROW;
          const esp = 5 + 6 * (l.cd.q / maxQ);
          const cor = l.disc.cor;
          return (
            <g key={l.cd.id}>
              <line x1={X0} x2={xT} y1={y} y2={y} style={{ stroke: cor }} strokeWidth={esp} strokeLinecap="round" />
              <g>
                <rect x={8} y={y - 13} width={62} height={26} rx={13} style={{ fill: cor }} />
                <text x={39} y={y + 4.5} className="mapa-sigla" textAnchor="middle" style={{ fill: textoSobre(cor) }}>{l.disc.sigla}</text>
                <text x={39} y={y + 30} className="mapa-peso" textAnchor="middle">≈{l.cd.q} q</text>
              </g>
              {l.disc.topicos.map((t, j) => {
                const x = X0 + 34 + j * GAP;
                const p = progressoTopico(progresso, l.cd.id, t.id);
                const s = stats?.porTopico?.[`${l.cd.id}.${t.id}`];
                const a = s && s.total >= 2 ? taxaAcerto(s) : null;
                const ehProx = proximo && proximo.d === l.cd.id && proximo.t === t.id;
                const abrir = () => onEstacao(l.cd.id, t.id);
                return (
                  <g
                    key={t.id}
                    className={`estacao-mapa ${ehProx ? "proxima" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${l.disc.nome}: ${t.nome}${p === 1 ? ", concluído" : p > 0 ? ", iniciado" : ""}`}
                    onClick={abrir}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), abrir())}
                  >
                    <circle cx={x} cy={y} r={20} className="mapa-alvo" />
                    {ehProx && <circle cx={x} cy={y} r={14} className="mapa-pulso" />}
                    <circle
                      cx={x}
                      cy={y}
                      r={8.5}
                      strokeWidth={3.5}
                      style={{ stroke: p === 1 ? "var(--texto)" : cor, fill: p === 1 ? cor : "var(--superficie)" }}
                    />
                    {p > 0 && p < 1 && <circle cx={x} cy={y} r={3.2} style={{ fill: cor }} />}
                    {a !== null && a < 0.6 && <circle cx={x + 8} cy={y - 8} r={4} className="mapa-alerta" />}
                    <text transform={`translate(${x + 3} ${y - 18}) rotate(-40)`} className={`mapa-nome ${p === 1 ? "feito" : ""}`}>
                      {nomeCurto(t, 24)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        <rect x={xT - 11} y={yIni} width={22} height={yFim - yIni} rx={11} className="mapa-terminal" />
      </svg>
    </div>
  );
}
