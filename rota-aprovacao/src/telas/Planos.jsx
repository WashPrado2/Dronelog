import { useEffect, useState } from "react";
import { Check, Minus } from "lucide-react";
import { useStore, VARIANTES_PRECO } from "../lib/store.jsx";
import { MARCA } from "../marca.js";
import { Voltar } from "../componentes/ui.jsx";

const RECURSOS = [
  { nome: "Mapa do edital, estações e lei seca", gratis: true, premium: true },
  { nome: "Provas no formato da banca (banco do app)", gratis: true, premium: true },
  { nome: "Cronograma semanal e revisões 1/7/30 dias", gratis: true, premium: true },
  { nome: "Sequência de dias e lembretes", gratis: true, premium: true },
  { nome: "Questões inéditas com IA", gratis: "5 por semana", premium: "Ilimitadas" },
  { nome: "Correção de redação por critério da banca", gratis: "1 por mês", premium: "8 por mês" },
  { nome: "Questões revisadas por professores", gratis: false, premium: true },
  { nome: "Simulados completos com ranking", gratis: false, premium: true },
  { nome: "Sincronizar entre aparelhos", gratis: false, premium: true },
];

function Celula({ v }) {
  if (v === true) return <Check size={16} strokeWidth={3} aria-label="Incluído" />;
  if (v === false) return <Minus size={16} aria-label="Não incluído" />;
  return <span>{v}</span>;
}

export default function Planos() {
  const { validacao, setValidacao, registrar, registrarEvento, ativo, meusConcursos, avisar } = useStore();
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
