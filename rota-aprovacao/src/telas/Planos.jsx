import { useEffect, useState } from "react";
import { Check, Crown, Minus } from "lucide-react";
import { useStore, VARIANTES_PRECO } from "../lib/store.jsx";
import { MARCA } from "../marca.js";
import { Voltar, formatarData } from "../componentes/ui.jsx";
import { garantirConta, usePremium } from "../componentes/Conta.jsx";
import { iniciarAssinatura } from "../lib/api.js";
import { textoLimite } from "../lib/planos.js";

function dinheiro(v) {
  return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Assinatura pelo Mercado Pago (aparece quando o pagamento está configurado na Vercel). */
function Assinar({ voltou }) {
  const { avisar } = useStore();
  const premium = usePremium();
  const [email, setEmail] = useState("");
  const [plano, setPlano] = useState("mensal");
  const [indo, setIndo] = useState(false);
  useEffect(() => {
    if (!voltou) return;
    // o Mercado Pago avisa o servidor em alguns segundos; confere algumas vezes
    let n = 0;
    const id = setInterval(() => {
      premium.recarregar();
      if (++n >= 6) clearInterval(id);
    }, 5000);
    return () => clearInterval(id);
  }, [voltou]); // eslint-disable-line react-hooks/exhaustive-deps

  if (premium.premium) {
    return (
      <div className="aviso aviso-ok">
        <strong><Crown size={14} aria-hidden="true" /> Você é Premium.</strong> {premium.ate ? `Renova em ${formatarData(premium.ate)}.` : ""} Obrigado por apoiar o app!
        <p className="texto-3 pequeno">Para cancelar, use a área de assinaturas do Mercado Pago.</p>
      </div>
    );
  }
  const precos = premium.precos || { mensal: 19.9, anual: 199 };
  const ir = async (e) => {
    e.preventDefault();
    setIndo(true);
    try {
      const conta = await garantirConta();
      const url = await iniciarAssinatura({ id: conta.id, email: email.trim(), plano });
      location.href = url;
    } catch (err) {
      avisar(err.message, "erro");
      setIndo(false);
    }
  };
  return (
    <form className="form-espera" onSubmit={ir}>
      <h2 className="titulo-2">Assinar o Premium</h2>
      {voltou && <p className="aviso">Confirmando o pagamento com o Mercado Pago… {premium.carregando ? "" : "Se demorar, volte a esta tela em alguns minutos."}</p>}
      <div className="dias-toggle">
        <button type="button" className={`dia-toggle ${plano === "mensal" ? "on" : ""}`} aria-pressed={plano === "mensal"} onClick={() => setPlano("mensal")}>Mensal · R$ {dinheiro(precos.mensal)}</button>
        <button type="button" className={`dia-toggle ${plano === "anual" ? "on" : ""}`} aria-pressed={plano === "anual"} onClick={() => setPlano("anual")}>Anual · R$ {dinheiro(precos.anual)}</button>
      </div>
      <label className="campo-rotulo">E-mail da sua conta do Mercado Pago<input id="assinar-email" className="campo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <button className="btn btn-pri btn-largo" type="submit" disabled={indo}>{indo ? "Abrindo o Mercado Pago…" : "Continuar para o pagamento"}</button>
      <p className="texto-3 pequeno">Ao continuar, você aceita os <a href="#/termos" className="link">Termos de uso</a> e a <a href="#/privacidade" className="link">Política de privacidade</a>. Pagamento seguro pelo Mercado Pago (cartão ou saldo). A assinatura fica ligada à conta deste aparelho; para usar em outros aparelhos, ative a sincronização em Ajustes → Conta.</p>
    </form>
  );
}

const RECURSOS = [
  { nome: "Mapa do edital, estações e lei seca", gratis: true, premium: true },
  { nome: "Provas no formato da banca e simulado da semana com ranking", gratis: true, premium: true },
  { nome: "Radar de editais com filtro pela sua formação", gratis: true, premium: true },
  { nome: "Cronograma, revisões 1/7/30 dias e alertas", gratis: true, premium: true },
  { nome: "Questões inéditas com IA", gratis: textoLimite("questoes"), premium: "Sem limite" },
  { nome: "Correção de redação por critério da banca", gratis: textoLimite("redacao"), premium: "Sem limite" },
  { nome: "Tutor para tirar dúvidas", gratis: textoLimite("tutor"), premium: "Sem limite" },
  { nome: "Leitura de edital com IA", gratis: textoLimite("edital"), premium: "Sem limite" },
  { nome: "Sincronizar entre aparelhos", gratis: false, premium: true },
];

function Celula({ v }) {
  if (v === true) return <Check size={16} strokeWidth={3} aria-label="Incluído" />;
  if (v === false) return <Minus size={16} aria-label="Não incluído" />;
  return <span>{v}</span>;
}

export default function Planos({ query }) {
  const { validacao, setValidacao, registrar, registrarEvento, ativo, meusConcursos, avisar, servidor } = useStore();
  const voltou = query?.get("assinatura") === "retorno";
  const variante = VARIANTES_PRECO.find((v) => v.id === validacao.variante) || VARIANTES_PRECO[0];
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [concurso, setConcurso] = useState(ativo?.nome || "");
  const [plano, setPlano] = useState("mensal");
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const inscrito = validacao.listaEspera;

  useEffect(() => {
    registrarEvento("planos_visto", variante.id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = async (e) => {
    e.preventDefault();
    if (!aceite) return avisar("Confirme que aceita receber o aviso por e-mail.", "erro");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return avisar("Informe um e-mail válido.", "erro");
    setEnviando(true);
    const enviado = await registrar("lista_espera", {
      nome: nome.trim(),
      email: email.trim().toLowerCase(),
      concurso: concurso.trim(),
      plano,
      preco: variante.preco,
      variante: variante.id,
      origem: "app",
      consentimento: true,
    });
    setEnviando(false);
    setValidacao((v) => ({ ...v, listaEspera: { em: new Date().toISOString(), plano, enviado } }));
    avisar(enviado ? "Pronto! Você está na lista de espera." : "Inscrição guardada. Ela será enviada quando houver conexão com o servidor.");
  };

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Planos</p>
        <h1 className="titulo-1">{MARCA.completo} Premium</h1>
        <p className="lead">O app continua grátis para estudar. O Premium está em preparação: entre na lista de espera e garanta o preço de lançamento.</p>
      </header>

      <div className="planos">
        <article className="plano">
          <p className="rotulo">Grátis</p>
          <p className="plano-preco"><strong>R$ 0</strong></p>
          <p className="texto-2 pequeno">Para começar hoje e criar o hábito.</p>
        </article>
        <article className="plano plano-premium">
          <p className="rotulo">Premium · lançamento</p>
          <p className="plano-preco"><small>R$</small><strong>{variante.preco}</strong><small>/mês</small></p>
          <p className="texto-2 pequeno">ou 12× no plano anual com 2 meses grátis.</p>
        </article>
      </div>

      <table className="tabela-planos">
        <thead>
          <tr><th scope="col">Recurso</th><th scope="col">Grátis</th><th scope="col">Premium</th></tr>
        </thead>
        <tbody>
          {RECURSOS.map((r) => (
            <tr key={r.nome}>
              <th scope="row">{r.nome}</th>
              <td><Celula v={r.gratis} /></td>
              <td><Celula v={r.premium} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {servidor.pagamento && (
        <section className="bloco">
          <p className="rotulo">Assinatura</p>
          <Assinar voltou={voltou} />
        </section>
      )}

      <section className="bloco">
        <p className="rotulo">Lista de espera</p>
        {inscrito ? (
          <div className="aviso aviso-ok">
            <strong>Você está na lista.</strong> Avisaremos por e-mail quando o Premium abrir, com o preço de lançamento de R$ {variante.preco}/mês.
            <div className="acoes-mini espaco-topo">
              <button className="btn-p btn-p-sec" onClick={() => setValidacao((v) => ({ ...v, listaEspera: null }))}>Inscrever outro e-mail</button>
            </div>
          </div>
        ) : (
          <form className="form-espera" onSubmit={enviar}>
            <h2 className="titulo-2">Quero ser avisado</h2>
            <label className="campo-rotulo">Nome<input id="espera-nome" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="given-name" /></label>
            <label className="campo-rotulo">E-mail<input id="espera-email" className="campo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" /></label>
            <label className="campo-rotulo">
              Concurso que você estuda
              <input id="espera-concurso" className="campo" list="espera-concursos" value={concurso} onChange={(e) => setConcurso(e.target.value)} maxLength={120} />
              <datalist id="espera-concursos">{meusConcursos.map((c) => <option key={c.id} value={c.nome} />)}</datalist>
            </label>
            <div className="campo-rotulo">
              Plano que você escolheria
              <div className="dias-toggle">
                {[{ id: "mensal", nome: "Mensal" }, { id: "anual", nome: "Anual" }, { id: "indeciso", nome: "Não sei" }].map((p) => (
                  <button key={p.id} type="button" className={`dia-toggle ${plano === p.id ? "on" : ""}`} aria-pressed={plano === p.id} onClick={() => { setPlano(p.id); registrarEvento("premium_clique", `${variante.id}:${p.id}`); }}>{p.nome}</button>
                ))}
              </div>
            </div>
            <label className="aceite">
              <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
              <span>Aceito receber por e-mail o aviso de lançamento do {MARCA.completo}. Meus dados servem só para isso e posso pedir a exclusão a qualquer momento (LGPD).</span>
            </label>
            <button className="btn btn-pri btn-largo" type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Entrar na lista de espera"}</button>
          </form>
        )}
      </section>
    </div>
  );
}
