import { useRef, useState } from "react";
import { ArrowRight, Download, Trash2, Upload } from "lucide-react";
import { useStore, CHAVES } from "../lib/store.jsx";
import { Externo, Link, Modal, Segmentado, Voltar } from "../componentes/ui.jsx";
import { PesquisaNps } from "../componentes/Extras.jsx";
import SeletorFormacao from "../componentes/Formacao.jsx";
import { PainelConta } from "../componentes/Conta.jsx";
import { nomesCursos } from "../lib/requisitos.js";
import { MARCA, AVISO_AFILIACAO } from "../marca.js";

function Status({ ok, verificando }) {
  if (verificando) return <span className="estado">verificando…</span>;
  return <span className={`estado ${ok ? "ok" : ""}`}>{ok ? "Ativo" : "Desligado"}</span>;
}

export default function Ajustes() {
  const { ajustes, setAjustes, servidor, questoesIA, setQuestoesIA, historico, avisar, confirmar, validacao, setValidacao, reportes } = useStore();
  const [opiniao, setOpiniao] = useState(false);
  const [formacao, setFormacao] = useState(false);
  const { perfil } = useStore();
  const pendentesIA = questoesIA.filter((q) => (q.status || "pendente") === "pendente").length;
  const reportesAbertos = reportes.filter((r) => !r.resolvido).length;
  const [ytKey, setYtKey] = useState(ajustes.ytKey || "");
  const [senha, setSenha] = useState(ajustes.senha || "");
  const arquivo = useRef(null);

  const exportar = () => {
    const dados = {};
    for (const k of CHAVES) {
      try {
        dados[k] = JSON.parse(localStorage.getItem(k) ?? "null");
      } catch {
        dados[k] = null;
      }
    }
    // a chave pessoal do YouTube e a senha não vão para o backup
    if (dados.ra_ajustes) dados.ra_ajustes = { ...dados.ra_ajustes, ytKey: "", senha: "" };
    const blob = new Blob([JSON.stringify({ app: "rota-aprovacao", versao: 1, data: new Date().toISOString(), dados }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rota-aprovacao-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importar = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== "rota-aprovacao" || !j.dados) throw new Error("Este arquivo não é um backup do app.");
      if (!(await confirmar({ titulo: "Importar backup?", texto: "Os dados deste aparelho serão substituídos pelos do arquivo.", botao: "Importar", perigo: true }))) return;
      for (const k of CHAVES) if (k in j.dados) localStorage.setItem(k, JSON.stringify(j.dados[k]));
      location.reload();
    } catch (err) {
      avisar(err.message || "Não foi possível importar.", "erro");
    } finally {
      e.target.value = "";
    }
  };

  const apagarTudo = async () => {
    if (!(await confirmar({ titulo: "Apagar todos os dados?", texto: "Destinos, progresso, provas e questões geradas serão apagados deste aparelho. Exporte um backup antes, se quiser guardar.", botao: "Apagar tudo", perigo: true }))) return;
    for (const k of CHAVES) localStorage.removeItem(k);
    location.hash = "#/";
    location.reload();
  };

  return (
    <div>
      <Voltar para="/" rotulo="Rota" />
      <header className="cab">
        <p className="rotulo">Ajustes</p>
        <h1 className="titulo-1">Painel de controle</h1>
      </header>

      <div className="painel-ajustes">
        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Aparência</h2>
          <Segmentado rotulo="Tema" valor={ajustes.tema || "auto"} onChange={(v) => setAjustes((a) => ({ ...a, tema: v }))}
            opcoes={[{ id: "auto", nome: "Automático" }, { id: "claro", nome: "Claro" }, { id: "escuro", nome: "Escuro" }]} />
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Recursos online</h2>
          <dl className="ajuste-lista">
            <div><dt>Questões inéditas com IA</dt><dd><Status ok={servidor.ia} verificando={servidor.verificando} /></dd></div>
            <div><dt>Correção de redação com IA</dt><dd><Status ok={servidor.ia} verificando={servidor.verificando} /></dd></div>
            <div><dt>Busca de vídeos no YouTube</dt><dd><Status ok={servidor.youtube || !!ajustes.ytKey} verificando={servidor.verificando} /></dd></div>
            <div><dt>Notificações de lembrete</dt><dd><Status ok={servidor.push} verificando={servidor.verificando} /></dd></div>
            <div><dt>Lista de concursos atualizada todo dia</dt><dd><Status ok={servidor.atualizacao} verificando={servidor.verificando} /></dd></div>
            <div><dt>Sincronização entre aparelhos</dt><dd><Status ok={servidor.sync} verificando={servidor.verificando} /></dd></div>
            <div><dt>Assinatura (Mercado Pago)</dt><dd><Status ok={servidor.pagamento} verificando={servidor.verificando} /></dd></div>
            <div><dt>Leitura de edital com IA</dt><dd><Status ok={servidor.ia} verificando={servidor.verificando} /></dd></div>
            <div><dt>Planilha (lista de espera e opiniões)</dt><dd><Status ok={servidor.registro} verificando={servidor.verificando} /></dd></div>
          </dl>
          <p className="texto-3 pequeno">Configure na Vercel (passo a passo no README). Sem eles, o app usa o banco próprio de questões, as aulas selecionadas, a autoavaliação de redação e o lembrete de calendário.</p>
        </section>

        {!servidor.youtube && (
          <section className="ajuste-sec">
            <h2 className="ajuste-tit">Chave pessoal do YouTube</h2>
            <p className="texto-3 pequeno">Fica salva só neste aparelho. <Externo href="https://developers.google.com/youtube/v3/getting-started" className="link">Como obter a chave</Externo></p>
            <input id="yt-key" className="campo" type="password" autoComplete="off" value={ytKey} onChange={(e) => setYtKey(e.target.value)} placeholder="AIza…" aria-label="Chave da API do YouTube" />
            <div className="acoes">
              <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, ytKey: ytKey.trim() })); avisar("Chave salva"); }}>Salvar chave</button>
              {ajustes.ytKey && <button className="btn btn-sec" onClick={() => { setYtKey(""); setAjustes((a) => ({ ...a, ytKey: "" })); }}>Remover</button>}
            </div>
          </section>
        )}

        {servidor.senha && (
          <section className="ajuste-sec">
            <h2 className="ajuste-tit">Senha do app</h2>
            <p className="texto-3 pequeno">Necessária para gerar questões com IA. Peça a quem publicou o app.</p>
            <input id="app-senha" className="campo" type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} aria-label="Senha do app" />
            <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, senha })); avisar("Senha salva"); }}>Salvar senha</button>
          </section>
        )}

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Conta e sincronização</h2>
          <PainelConta />
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Minha formação</h2>
          <p className="texto-3 pequeno">Usada para mostrar só os concursos que aceitam o seu curso, em Editais abertos.</p>
          <button className="ajuste-link botao-limpo" onClick={() => setFormacao(true)}>
            <span><strong>{perfil.cursos?.length ? nomesCursos(perfil.cursos).join(", ") : perfil.nivel === "medio" ? "Ensino médio" : "Não informada"}</strong><small>Toque para {perfil.cursos?.length || perfil.nivel ? "trocar" : "informar"}</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <Modal aberto={formacao} onFechar={() => setFormacao(false)} titulo="Sua formação">
            <SeletorFormacao aoSalvar={() => { setFormacao(false); avisar("Formação salva"); }} />
          </Modal>
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Estudo</h2>
          <Link para="/cronograma" className="ajuste-link"><span><strong>Meta diária e lembretes</strong><small>Questões por dia, horário e dias da semana</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
          <Link para="/planos" className="ajuste-link"><span><strong>Planos e Premium</strong><small>Assinatura, limites do plano grátis e lista de espera</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Conteúdo revisado</h2>
          <label className="interruptor">
            <input type="checkbox" checked={!!ajustes.soRevisadas} onChange={(e) => setAjustes((a) => ({ ...a, soRevisadas: e.target.checked }))} />
            <span>Nas provas, usar só questões de IA aprovadas por professor</span>
          </label>
          <Link para="/sala" className="ajuste-link"><span><strong>Sala de revisão</strong><small>{pendentesIA} {pendentesIA === 1 ? "questão" : "questões"} de IA {pendentesIA === 1 ? "pendente" : "pendentes"} · {reportesAbertos} {reportesAbertos === 1 ? "erro reportado" : "erros reportados"}</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Privacidade e opinião</h2>
          <label className="interruptor">
            <input type="checkbox" checked={validacao.consentimento === true} onChange={(e) => setValidacao((v) => ({ ...v, consentimento: e.target.checked }))} />
            <span>Enviar estatísticas anônimas de uso (dias de estudo, questões, concurso). Sem nome nem e-mail.</span>
          </label>
          {opiniao ? (
            <PesquisaNps forcar aoTerminar={() => setOpiniao(false)} />
          ) : (
            <button className="btn btn-sec btn-largo" onClick={() => setOpiniao(true)}>Dar minha opinião sobre o app</button>
          )}
          {validacao.fila?.length > 0 && <p className="texto-3 pequeno">{validacao.fila.length} registro(s) aguardando envio para a planilha.</p>}
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Seus dados</h2>
          <p className="texto-3 pequeno">Tudo fica salvo neste aparelho e funciona sem internet. {historico.length} prova(s) no histórico · {questoesIA.length} questão(ões) de IA guardadas.</p>
          <div className="acoes">
            <button className="btn btn-sec" onClick={exportar}><Download size={16} aria-hidden="true" /> Exportar backup</button>
            <button className="btn btn-sec" onClick={() => arquivo.current?.click()}><Upload size={16} aria-hidden="true" /> Importar backup</button>
            <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
          </div>
          {questoesIA.length > 0 && (
            <button className="btn btn-sec btn-largo" onClick={async () => { if (await confirmar({ titulo: "Apagar as questões geradas por IA?", botao: "Apagar", perigo: true })) setQuestoesIA([]); }}>
              Apagar questões geradas por IA
            </button>
          )}
          <button className="btn btn-perigo-sec btn-largo" onClick={apagarTudo}><Trash2 size={16} aria-hidden="true" /> Apagar todos os dados</button>
        </section>

        <section className="ajuste-sec">
          <h2 className="ajuste-tit">Sobre</h2>
          <p className="texto-3 pequeno">
            {MARCA.completo} é um app de apoio aos estudos. As questões do banco foram escritas para o app, no estilo das bancas; as geradas por IA podem conter erros. Confira sempre a lei e o edital oficial. Banca e matérias seguem o último edital conhecido de cada concurso.
          </p>
          <p className="texto-3 pequeno">{AVISO_AFILIACAO}</p>
          <p className="texto-3 pequeno"><Link para="/privacidade" className="link">Política de privacidade</Link> · <Link para="/termos" className="link">Termos de uso</Link></p>
        </section>
      </div>
    </div>
  );
}
