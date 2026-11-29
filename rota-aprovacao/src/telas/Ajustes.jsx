import { useRef, useState } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { useStore, CHAVES } from "../lib/store.jsx";
import { Externo, Segmentado, Voltar } from "../componentes/ui.jsx";

function Status({ ok, verificando }) {
  if (verificando) return <span className="estado">verificando…</span>;
  return <span className={`estado ${ok ? "ok" : ""}`}>{ok ? "Ativo" : "Desligado"}</span>;
}

export default function Ajustes() {
  const { ajustes, setAjustes, servidor, questoesIA, setQuestoesIA, historico, avisar, confirmar } = useStore();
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
            <div><dt>Lista de vídeos no app</dt><dd><Status ok={servidor.youtube || !!ajustes.ytKey} verificando={servidor.verificando} /></dd></div>
          </dl>
          <p className="texto-3 pequeno">Configure na Vercel com as variáveis ANTHROPIC_API_KEY e YOUTUBE_API_KEY (passo a passo no README). Sem elas, o app usa o banco próprio de questões e atalhos de busca.</p>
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
            Rota da Aprovação é um app de apoio aos estudos. As questões do banco foram escritas para o app, no estilo das bancas; as geradas por IA podem conter erros. Confira sempre a lei e o edital oficial. Banca e matérias seguem o último edital conhecido de cada concurso.
          </p>
        </section>
      </div>
    </div>
  );
}
