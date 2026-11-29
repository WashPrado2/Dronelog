import { useRef, useState } from "react";
import { useStore, CHAVES } from "../lib/store.jsx";
import { Cabecalho, Externo, Secao, Segmentado } from "../componentes/ui.jsx";

function Status({ ok, verificando }) {
  if (verificando) return <span className="chip">verificando…</span>;
  return ok ? <span className="chip chip-ok">Ativo</span> : <span className="chip">Desativado</span>;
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
      if (j.app !== "rota-aprovacao" || !j.dados) throw new Error("Arquivo não é um backup do app.");
      if (!(await confirmar({ titulo: "Importar backup?", texto: "Os dados deste aparelho serão substituídos pelos do arquivo.", botao: "Importar", perigo: true }))) return;
      for (const k of CHAVES) {
        if (k in j.dados) localStorage.setItem(k, JSON.stringify(j.dados[k]));
      }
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
      <Cabecalho titulo="Ajustes" />

      <Secao titulo="Aparência" icone="🎨">
        <Segmentado
          rotulo="Tema"
          valor={ajustes.tema || "auto"}
          onChange={(v) => setAjustes((a) => ({ ...a, tema: v }))}
          opcoes={[{ id: "auto", nome: "Automático" }, { id: "claro", nome: "Claro" }, { id: "escuro", nome: "Escuro" }]}
        />
      </Secao>

      <Secao titulo="Recursos online" icone="🌐">
        <div className="card">
          <div className="linha-resumo"><span>✨ Questões inéditas com IA</span><Status ok={servidor.ia} verificando={servidor.verificando} /></div>
          <div className="linha-resumo espaco-topo"><span>🎥 Lista de vídeos do YouTube no app</span><Status ok={servidor.youtube || !!ajustes.ytKey} verificando={servidor.verificando} /></div>
          <p className="muted pequeno espaco-topo">
            Os dois recursos são opcionais e se configuram na Vercel (variáveis <code>ANTHROPIC_API_KEY</code> e <code>YOUTUBE_API_KEY</code>). O passo a passo está no README do projeto. Sem eles, o app funciona com o banco de questões próprio e com atalhos de busca no YouTube.
          </p>
        </div>
      </Secao>

      {!servidor.youtube && (
        <Secao titulo="Chave pessoal do YouTube (opcional)" icone="🔑">
          <div className="card form">
            <p className="muted pequeno">
              Alternativa à configuração na Vercel: cole aqui uma chave da YouTube Data API v3. Ela fica salva só neste aparelho.{" "}
              <Externo href="https://developers.google.com/youtube/v3/getting-started">Como obter a chave ↗</Externo>
            </p>
            <input className="campo" type="password" autoComplete="off" value={ytKey} onChange={(e) => setYtKey(e.target.value)} placeholder="AIza…" aria-label="Chave da API do YouTube" />
            <div className="acoes">
              <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, ytKey: ytKey.trim() })); avisar("Chave salva ✓"); }}>Salvar</button>
              {ajustes.ytKey && <button className="btn btn-sec" onClick={() => { setYtKey(""); setAjustes((a) => ({ ...a, ytKey: "" })); }}>Remover</button>}
            </div>
          </div>
        </Secao>
      )}

      {servidor.senha && (
        <Secao titulo="Senha do app" icone="🔒">
          <div className="card form">
            <p className="muted pequeno">Este app foi protegido com senha para gerar questões com IA. Peça a senha a quem configurou.</p>
            <input className="campo" type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} aria-label="Senha do app" />
            <button className="btn btn-pri" onClick={() => { setAjustes((a) => ({ ...a, senha })); avisar("Senha salva ✓"); }}>Salvar</button>
          </div>
        </Secao>
      )}

      <Secao titulo="Seus dados" icone="💾">
        <div className="card">
          <p className="muted pequeno">
            Tudo fica salvo neste aparelho (funciona offline). {historico.length} simulado(s) no histórico · {questoesIA.length} questão(ões) geradas por IA guardadas.
          </p>
          <div className="acoes">
            <button className="btn btn-sec" onClick={exportar}>⬇️ Exportar backup</button>
            <button className="btn btn-sec" onClick={() => arquivo.current?.click()}>⬆️ Importar backup</button>
            <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={importar} />
          </div>
          {questoesIA.length > 0 && (
            <button className="btn btn-sec btn-bloco espaco-topo" onClick={async () => { if (await confirmar({ titulo: "Apagar as questões geradas por IA?", botao: "Apagar", perigo: true })) setQuestoesIA([]); }}>
              Apagar questões geradas por IA
            </button>
          )}
          <button className="btn btn-perigo btn-bloco espaco-topo" onClick={apagarTudo}>Apagar todos os dados</button>
        </div>
      </Secao>

      <Secao titulo="Sobre" icone="ℹ️">
        <p className="muted pequeno">
          Rota da Aprovação é um app de apoio aos estudos. As questões do banco foram escritas para o app, no estilo das bancas, e as geradas por IA podem conter erros: confira sempre a lei e o edital oficial. Banca e distribuição de matérias seguem o último edital conhecido de cada concurso.
        </p>
      </Secao>
    </div>
  );
}
