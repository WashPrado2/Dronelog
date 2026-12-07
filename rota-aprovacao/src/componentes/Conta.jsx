import { useEffect, useRef, useState } from "react";
import { Cloud, Copy, Crown, Eye, EyeOff, LogOut, RefreshCw } from "lucide-react";
import { CHAVES, useStore } from "../lib/store.jsx";
import { aplicarPacote, cifrar, codigoValido, decifrar, derivar, impressao, lerConta, montarPacote, novoCodigo, salvarConta } from "../lib/sync.js";
import { baixarSync, enviarSync, situacaoPremium } from "../lib/api.js";
import { formatarData } from "./ui.jsx";

let rodando = false;

function temDadosDeEstudo(p) {
  return Boolean(p.ra_meus?.length || p.ra_historico?.length || Object.keys(p.ra_progresso || {}).length);
}

/** Uma rodada de sincronização: baixa se houver versão mais nova, envia se algo mudou aqui. */
export async function sincronizar({ confirmar, forcar = false } = {}) {
  if (rodando) return "ocupado";
  const conta = lerConta();
  if (!conta?.codigo) return "sem_conta";
  rodando = true;
  try {
    const { id, token, chave } = await derivar(conta.codigo);
    let versao = conta.versao || 0;
    const local = montarPacote(CHAVES);
    const hashLocal = await impressao(local);
    const remoto = await baixarSync(id);
    if (remoto && remoto.versao > versao) {
      const mudouAqui = conta.ultimoHash ? hashLocal !== conta.ultimoHash : temDadosDeEstudo(local);
      const usarNuvem = !mudouAqui || (confirmar && (await confirmar({
        titulo: "Há dados mais novos em outro aparelho",
        texto: "Usar os dados da nuvem? Os deste aparelho serão substituídos. Em Cancelar, os dados deste aparelho é que vão para a nuvem.",
        botao: "Usar os da nuvem",
      })));
      if (usarNuvem) {
        aplicarPacote(await decifrar(chave, remoto), CHAVES);
        salvarConta({ ...conta, id, versao: remoto.versao, ultimoHash: await impressao(montarPacote(CHAVES)), ultimaSync: remoto.em });
        location.reload();
        return "baixado";
      }
      versao = remoto.versao;
    }
    if (!forcar && remoto && hashLocal === conta.ultimoHash) return "em_dia";
    const r = await enviarSync({ id, token, versaoBase: versao, ...(await cifrar(chave, local)) });
    if (r.conflito) return "conflito";
    salvarConta({ ...lerConta(), id, versao: r.versao, ultimoHash: hashLocal, ultimaSync: r.em });
    return "enviado";
  } finally {
    rodando = false;
  }
}

/** Sincroniza sozinho: ao abrir o app, a cada minuto e ao sair dele. */
export function useSincronizacao() {
  const { servidor, confirmar } = useStore();
  useEffect(() => {
    if (!servidor.sync || !lerConta()?.codigo) return;
    const rodar = () => sincronizar({ confirmar }).catch(() => {});
    const inicio = setTimeout(rodar, 2500);
    const intervalo = setInterval(rodar, 60000);
    const aoSair = () => document.visibilityState === "hidden" && rodar();
    document.addEventListener("visibilitychange", aoSair);
    return () => {
      clearTimeout(inicio);
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", aoSair);
    };
  }, [servidor.sync]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function usePremium() {
  const { servidor } = useStore();
  const [estado, setEstado] = useState({ premium: false, ate: null, carregando: false });
  const recarregar = async () => {
    const id = lerConta()?.id;
    if (!id || !(servidor.pagamento || servidor.sync)) return;
    setEstado((e) => ({ ...e, carregando: true }));
    try {
      const r = await situacaoPremium(id);
      setEstado({ premium: r.premium, ate: r.ate, status: r.status, precos: r.precos, carregando: false });
    } catch {
      setEstado((e) => ({ ...e, carregando: false }));
    }
  };
  useEffect(() => {
    recarregar();
  }, [servidor.pagamento, servidor.sync]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...estado, recarregar };
}

/** Cria a conta deste aparelho (se ainda não existir) e devolve o id público. */
export async function garantirConta(apelido = "") {
  const atual = lerConta();
  if (atual?.codigo) return atual;
  const codigo = novoCodigo();
  const { id } = await derivar(codigo);
  const conta = { codigo, id, apelido, versao: 0, criadaEm: new Date().toISOString() };
  salvarConta(conta);
  return conta;
}

export function PainelConta() {
  const { servidor, avisar, confirmar } = useStore();
  const [conta, setConta] = useState(() => lerConta());
  const [mostrar, setMostrar] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const premium = usePremium();
  const campo = useRef(null);
  const atualizar = () => setConta(lerConta());

  if (!servidor.sync) {
    return <p className="texto-3 pequeno">A sincronização entre aparelhos aparece quando o app está publicado com o Redis (Upstash) configurado. Enquanto isso, use Exportar e Importar backup.</p>;
  }

  const criar = async () => {
    setOcupado(true);
    try {
      await garantirConta();
      atualizar();
      const r = await sincronizar({ confirmar, forcar: true });
      avisar(r === "enviado" ? "Conta criada e dados enviados. Guarde o código!" : "Conta criada. Guarde o código!");
      setMostrar(true);
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setOcupado(false);
    }
  };

  const entrar = async (e) => {
    e.preventDefault();
    const c = codigo.trim();
    if (!codigoValido(c)) return avisar("Código inválido: confira se copiou inteiro (43 caracteres).", "erro");
    setOcupado(true);
    try {
      const { id } = await derivar(c);
      salvarConta({ codigo: c, id, versao: 0, ultimoHash: null });
      atualizar();
      const r = await sincronizar({ confirmar });
      if (r !== "baixado") avisar("Conta conectada neste aparelho.");
    } catch (err) {
      avisar(err.message, "erro");
    } finally {
      setOcupado(false);
    }
  };

  const agora = async () => {
    setOcupado(true);
    try {
      const r = await sincronizar({ confirmar, forcar: true });
      atualizar();
      avisar(r === "enviado" ? "Dados enviados para a nuvem" : r === "conflito" ? "Outro aparelho enviou antes: tente de novo" : "Tudo em dia");
    } catch (e) {
      avisar(e.message, "erro");
    } finally {
      setOcupado(false);
    }
  };

  const sair = async () => {
    if (!(await confirmar({ titulo: "Desconectar este aparelho?", texto: "Os dados continuam aqui e na nuvem. Para voltar, use o código de sincronização.", botao: "Desconectar" }))) return;
    salvarConta(null);
    atualizar();
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(conta.codigo);
      avisar("Código copiado");
    } catch {
      setMostrar(true);
      campo.current?.select();
    }
  };

  if (!conta?.codigo) {
    return (
      <div className="conta">
        <p className="texto-2 pequeno">Crie uma conta para levar seu progresso para outros aparelhos. Não precisa de e-mail nem senha: o app gera um código secreto e os dados vão criptografados.</p>
        <div className="acoes">
          <button className="btn btn-pri" onClick={criar} disabled={ocupado}><Cloud size={16} aria-hidden="true" /> Criar conta neste aparelho</button>
          <button className="btn btn-sec" onClick={() => setEntrando((v) => !v)}>Já tenho um código</button>
        </div>
        {entrando && (
          <form className="conta-entrar" onSubmit={entrar}>
            <label className="campo-rotulo">
              Código de sincronização
              <input id="codigo-sync" className="campo campo-mono" value={codigo} onChange={(e) => setCodigo(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Cole aqui o código do outro aparelho" />
            </label>
            <button className="btn btn-pri" type="submit" disabled={ocupado}>Conectar</button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="conta">
      <div className="conta-status">
        <Cloud size={18} aria-hidden="true" />
        <span>
          <strong>Sincronização ligada</strong>
          <small>{conta.ultimaSync ? `Última: ${formatarData(conta.ultimaSync)} às ${new Date(conta.ultimaSync).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Ainda não sincronizado"}</small>
        </span>
        {premium.premium && <span className="selo-premium"><Crown size={12} aria-hidden="true" /> Premium</span>}
      </div>
      <label className="campo-rotulo">
        Código de sincronização (guarde em lugar seguro)
        <span className="conta-codigo">
          <input ref={campo} className="campo campo-mono" readOnly type={mostrar ? "text" : "password"} value={conta.codigo} aria-label="Código de sincronização" />
          <button className="icone-btn" onClick={() => setMostrar((v) => !v)} aria-label={mostrar ? "Esconder código" : "Mostrar código"}>{mostrar ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          <button className="icone-btn" onClick={copiar} aria-label="Copiar código"><Copy size={16} /></button>
        </span>
      </label>
      <p className="texto-3 pequeno">No outro aparelho: Ajustes → Conta → “Já tenho um código”. Quem tiver este código vê seus dados de estudo; não compartilhe.</p>
      <div className="acoes">
        <button className="btn btn-sec" onClick={agora} disabled={ocupado}><RefreshCw size={16} aria-hidden="true" className={ocupado ? "girando" : ""} /> Sincronizar agora</button>
        <button className="btn btn-sec" onClick={sair}><LogOut size={16} aria-hidden="true" /> Desconectar</button>
      </div>
      {premium.premium && premium.ate && <p className="texto-3 pequeno">Premium ativo até {formatarData(premium.ate)} (renova sozinho).</p>}
    </div>
  );
}
