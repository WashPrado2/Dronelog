import { useRef, useState } from "react";
import { Download, Info, KeyRound, Lock, MonitorPlay, Moon, Sparkles, Trash2, Upload } from "lucide-react";
import { useStore, CHAVES } from "../lib/store.jsx";
import { Externo, Secao, Segmentado, Topo } from "../componentes/ui.jsx";

function Status({ ok, verificando }) {
  if (verificando) return <span className="etiqueta">verificando…</span>;
  return ok ? <span className="etiqueta etiqueta-ok">Ativo</span> : <span className="etiqueta">Desativado</span>;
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
    if (!(await confirmar({ titulo: "Apagar todos os dados?", texto: "Concursos, progresso, simulados e questões geradas serão apagados deste aparelho. Exporte um backup antes, se quiser guardar.", botao: "Apagar tudo", perigo: true }))) return;
    for (const k of CHAVES) localStorage.removeItem(k);
    location.hash = "#/";
    location.reload();
  };

  return (
    <div>
      <Topo sobre="Preferências" titulo="Ajustes" />

      <Secao sobre="Aparência" titulo="Tema">
        <div className="grupo-ajustes">
          <div className="ajuste">
            <Moon size={18} aria-hidden="true" />
            <span className="ajuste-txt"><strong>Claro ou escuro</strong><small>“Automático” segue o seu aparelho.</small></span>
          </div>
          <Segmentado rotulo="Tema" valor={ajustes.tema || "auto"} onChange={(v) => setAjustes((a) => ({ ...a, tema: v }))}
            opcoes={[{ id: "auto", nome: "Automático" }, { id: "claro", nome: "Claro" }, { id: "escuro", nome: "Escuro" }]} />
        </div>
      </Secao>

      <Secao sobre="Online" titulo="Recursos opcionais">
        <div className="grupo-ajustes">
          <div className="ajuste">
            <Sparkles size={18} aria-hidden="true" />
            <span className="ajuste-txt"><strong>Questões inéditas com IA</strong><small>Variável ANTHROPIC_API_KEY na Vercel</small></span>
            <Status ok={servidor.ia} verificando={servidor.verificando} />
          </div>
          <div className="ajuste">
            <MonitorPlay size={18} aria-hidden="true" />
            <span className="ajuste-txt"><strong>Lista de vídeos no app</strong><small>YOUTUBE_API_KEY na Vercel ou chave pessoal abaixo</small></span>
            <Status ok={servidor.youtube || !!ajustes.ytKey} verificando={servidor.verificando} />
          </div>
          <p className="texto-3 pequeno">Sem esses recursos, o app funciona com o banco de questões próprio e os atalhos de busca. O passo a passo está no README do projeto.</p>
        </div>
      </Secao>

      {!servidor.youtube && (
        <Secao sobre="YouTube" titulo="Chave pessoal">
          <div className="grupo-ajustes form">
            <div className="ajuste">
              <KeyRound size={18} aria-hidden="true" />
              <span className="ajuste-txt">
                <strong>YouTube Data API v3</strong>
                <small>Fica salva só neste aparelho. <Externo href="https://developers.google.com/youtube/v3/getting-started" className="link">Como obter</Externo></small>
              </span>
            </div>
            <input id="yt-key" className="campo" type="password" autoComplete="off" value={ytKey} onChange={(e) => setYtKey(e.target.value)} placeholder="AIza…" aria-label="Chave da API do YouTube" />
            <div className="acoes">
              <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, ytKey: ytKey.trim() })); avisar("Chave salva"); }}>Salvar chave</button>
              {ajustes.ytKey && <button className="btn btn-claro" onClick={() => { setYtKey(""); setAjustes((a) => ({ ...a, ytKey: "" })); }}>Remover</button>}
            </div>
          </div>
        </Secao>
      )}

      {servidor.senha && (
        <Secao sobre="Acesso" titulo="Senha do app">
          <div className="grupo-ajustes form">
            <div className="ajuste">
              <Lock size={18} aria-hidden="true" />
              <span className="ajuste-txt"><strong>Senha para gerar questões com IA</strong><small>Peça a quem publicou o app.</small></span>
            </div>
            <input id="app-senha" className="campo" type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} aria-label="Senha do app" />
            <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, senha })); avisar("Senha salva"); }}>Salvar senha</button>
          </div>
        </Secao>
      )}

      <Secao sobre="Armazenamento" titulo="Seus dados">
        <div className="grupo-ajustes">
          <p className="texto-2 pequeno">Tudo fica salvo neste aparelho e funciona offline. {historico.length} simulado(s) no histórico · {questoesIA.length} questão(ões) de IA guardadas.</p>
          <div className="acoes">
            <button className="btn btn-claro" onClick={exportar}><Download size={16} aria-hidden="true" /> Exportar backup</button>
            <button className="btn btn-claro" onClick={() => arquivo.current?.click()}><Upload size={16} aria-hidden="true" /> Importar backup</button>
            <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
          </div>
          {questoesIA.length > 0 && (
            <button className="btn btn-claro btn-bloco" onClick={async () => { if (await confirmar({ titulo: "Apagar as questões geradas por IA?", botao: "Apagar", perigo: true })) setQuestoesIA([]); }}>
              Apagar questões geradas por IA
            </button>
          )}
          <button className="btn btn-perigo-claro btn-bloco" onClick={apagarTudo}><Trash2 size={16} aria-hidden="true" /> Apagar todos os dados</button>
        </div>
      </Secao>

      <Secao sobre="Sobre" titulo="Rota da Aprovação">
        <div className="grupo-ajustes">
          <div className="ajuste">
            <Info size={18} aria-hidden="true" />
            <p className="texto-2 pequeno">
              App de apoio aos estudos. As questões do banco foram escritas para o app, no estilo das bancas; as geradas por IA podem conter erros. Confira sempre a lei e o edital oficial. Banca e matérias seguem o último edital conhecido de cada concurso.
            </p>
          </div>
        </div>
      </Secao>
    </div>
  );
}
