import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { useStore } from "../lib/store.jsx";
import { montarSemanal, chaveSemanal, TAMANHO_SEMANAL } from "../lib/semanal.js";
import { segundaDaSemana } from "../lib/datas.js";
import { enviarRanking, verRanking } from "../lib/api.js";
import { lerConta, salvarConta } from "../lib/sync.js";
import { garantirConta } from "./Conta.jsx";
import { ir } from "./ui.jsx";

/** Convite para o simulado da semana (na folha de rosto da prova). */
export function CartaoSemanal() {
  const { ativo, banco, hoje, setProva, avisar, servidor, historico } = useStore();
  const [rank, setRank] = useState(null);
  const semana = segundaDaSemana(hoje);
  const chave = ativo ? chaveSemanal(ativo) : "";
  const feito = historico.find((h) => h.semanal?.semana === semana && h.semanal?.chave === chave);
  useEffect(() => {
    if (!servidor.ranking || !ativo) return;
    verRanking({ semana, chave, id: lerConta()?.id }).then(setRank).catch(() => {});
  }, [servidor.ranking, chave, semana]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ativo) return null;
  const comecar = () => {
    const p = montarSemanal({ concurso: ativo, banco, hoje });
    if (p.itens.length < 5) return avisar("Ainda não há questões suficientes do banco do app para este concurso.", "erro");
    setProva(p);
    ir("/prova");
  };
  return (
    <section className="semanal">
      <div className="semanal-cab">
        <Trophy size={22} aria-hidden="true" />
        <span>
          <strong>Simulado da semana</strong>
          <small>{TAMANHO_SEMANAL} questões iguais para todos que estudam para {ativo.orgao} · {rank ? `${rank.participantes} ${rank.participantes === 1 ? "participante" : "participantes"}` : "ranking semanal"}</small>
        </span>
      </div>
      {feito ? (
        <div className="acoes-mini">
          <button className="btn-p" onClick={() => ir(`/resultado/${feito.id}`)}>Ver meu resultado e o ranking</button>
        </div>
      ) : (
        <button className="btn btn-pri btn-largo" onClick={comecar}>Fazer o simulado da semana</button>
      )}
      {rank?.minha && <p className="texto-3 pequeno">Você está em {rank.minha.posicao}º de {rank.participantes}.</p>}
    </section>
  );
}

/** Ranking no resultado do simulado da semana: envia a nota (uma vez) e mostra a posição. */
export function RankingSemanal({ resultado }) {
  const { servidor, avisar } = useStore();
  const [apelido, setApelido] = useState(() => lerConta()?.apelido || "");
  const [rank, setRank] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const { semana, chave } = resultado.semanal;
  const contaId = lerConta()?.id;

  const carregar = () => verRanking({ semana, chave, id: lerConta()?.id }).then(setRank).catch(() => {});
  useEffect(() => {
    if (servidor.ranking) carregar();
  }, [servidor.ranking]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!servidor.ranking) return <p className="texto-3 pequeno">O ranking aparece quando o app está publicado com o Redis configurado.</p>;

  const entrar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const conta = await garantirConta(apelido.trim());
      salvarConta({ ...lerConta(), apelido: apelido.trim() });
      await enviarRanking({ id: conta.id, semana, chave, apelido: apelido.trim(), nota: resultado.nota, total: resultado.total, certas: resultado.certas, duracaoSeg: resultado.duracaoSeg });
      await carregar();
      avisar("Sua nota entrou no ranking da semana");
    } catch (err) {
      avisar(err.message, "erro");
    } finally {
      setEnviando(false);
    }
  };

  const jaEntrou = Boolean(rank?.minha) && contaId;
  return (
    <div className="ranking">
      {!jaEntrou && (
        <form className="ranking-entrar" onSubmit={entrar}>
          <label className="campo-rotulo">
            Seu apelido no ranking
            <input id="apelido-ranking" className="campo" value={apelido} onChange={(e) => setApelido(e.target.value)} maxLength={24} placeholder="Ex.: Futuro Agente" />
          </label>
          <button className="btn btn-pri" type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Entrar no ranking"}</button>
          <p className="texto-3 pequeno">Vale a primeira tentativa da semana. Só o apelido e a nota aparecem para os outros.</p>
        </form>
      )}
      {rank && (
        <>
          {rank.minha && <p className="ranking-minha">Você está em <strong>{rank.minha.posicao}º</strong> de {rank.participantes}</p>}
          <ol className="ranking-lista">
            {rank.topo.map((p) => (
              <li key={p.posicao} className={p.voce ? "voce" : ""}>
                <span className="ranking-pos">{p.posicao}º</span>
                <span className="ranking-nome">{p.apelido}{p.voce ? " (você)" : ""}</span>
                <span className="ranking-nota">{p.nota}<small>/{p.total}</small></span>
              </li>
            ))}
          </ol>
          {!rank.topo.length && <p className="texto-3 pequeno">Ninguém entrou no ranking desta semana ainda.</p>}
        </>
      )}
    </div>
  );
}
