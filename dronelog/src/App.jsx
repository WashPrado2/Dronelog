// DroneLog — pulverização com drone.
// Abas: Hoje (janela de pulverização) · Áreas (talhões) · Calda · Caderno (registros do MAPA) · Ajustes.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Hoje from './components/Hoje.jsx';
import Areas from './components/Areas.jsx';
import AreaEditor from './components/AreaEditor.jsx';
import Calda from './components/Calda.jsx';
import Caderno, { RegistroVer, RelatorioTela, duplicarRegistro } from './components/Caderno.jsx';
import RegistroForm, { novoRegistro } from './components/RegistroForm.jsx';
import Ajustes from './components/Ajustes.jsx';
import { Icone, useConfirmar } from './components/ui.jsx';
import { CHAVES, AJUSTES_PADRAO, completarAjustes, useGuardado } from './lib/store.js';
import { imprimir as mandarImprimir } from './services/arquivos.js';

const ABAS = [
  { id: 'hoje', nome: 'Hoje' },
  { id: 'areas', nome: 'Áreas' },
  { id: 'calda', nome: 'Calda' },
  { id: 'caderno', nome: 'Caderno' },
  { id: 'ajustes', nome: 'Ajustes' },
];

const colocar = (lista, item) => (lista.some((x) => x.id === item.id) ? lista.map((x) => (x.id === item.id ? item : x)) : [...lista, item]);

export default function App() {
  const [areas, setAreas] = useGuardado(CHAVES.areas, []);
  const [registros, setRegistros] = useGuardado(CHAVES.registros, []);
  const [ajustes, setAjustes] = useGuardado(CHAVES.ajustes, AJUSTES_PADRAO, completarAjustes);
  const [aba, setAba] = useState(() => ABAS.find((a) => `#${a.id}` === window.location.hash)?.id || 'hoje');
  const [pilha, setPilha] = useState([]); // telas abertas por cima das abas
  const [aviso, setAviso] = useState(null);
  const [confirmar, dialogo] = useConfirmar();
  const [folha, setFolha] = useState(null);
  const guarda = useRef(null); // tela de cima com coisa não salva: () => true
  const confirmarRef = useRef(confirmar);
  confirmarRef.current = confirmar;

  useEffect(() => { window.history.replaceState(window.history.state, '', `#${aba}`); }, [aba]);

  const toast = useCallback((msg, tipo = 'ok') => setAviso({ msg, tipo, id: Date.now() }), []);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'erro' ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  // telas por cima entram no histórico: o "voltar" do celular fecha a tela, não o app
  const abrir = useCallback((tela) => {
    window.history.pushState({ dl: true }, '');
    setPilha((p) => [...p, tela]);
  }, []);
  const fechar = useCallback(() => window.history.back(), []);
  const trocar = useCallback((tela) => { guarda.current = null; setPilha((p) => [...p.slice(0, -1), tela]); }, []);
  const salvoFechar = useCallback(() => { guarda.current = null; window.history.back(); }, []);
  useEffect(() => {
    const onPop = async () => {
      if (guarda.current?.()) {
        window.history.pushState({ dl: true }, '');
        if (await confirmarRef.current('Sair sem salvar? O que você mudou será perdido.', { sim: 'Sair sem salvar', perigo: true })) {
          guarda.current = null;
          window.history.back();
        }
        return;
      }
      setPilha((p) => p.slice(0, -1));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const definirGuarda = useCallback((fn) => { guarda.current = fn; }, []);

  // imprimir / salvar PDF: a folha vai para fora do app e o navegador abre a impressão
  const imprimir = useCallback((el, titulo) => setFolha({ el, titulo, n: Date.now() }), []);
  useEffect(() => {
    if (!folha) return undefined;
    const t = setTimeout(() => {
      const antes = document.title;
      document.title = folha.titulo || antes;
      mandarImprimir(document.getElementById('impressao')).finally(() => setTimeout(() => { document.title = antes; }, 1500));
    }, 80);
    return () => clearTimeout(t);
  }, [folha]);

  const novaArea = () => abrir({ tipo: 'area', origem: aba });
  const abrirArea = (id) => abrir({ tipo: 'area', id });
  const novaAplicacao = (prefill = {}) => abrir({ tipo: 'registro', inicial: novoRegistro(prefill, areas, ajustes), nova: true });

  function tela(t) {
    if (t.tipo === 'area') {
      const area = t.id ? areas.find((a) => a.id === t.id) : null;
      return (
        <AreaEditor area={area} outras={areas.filter((a) => a.id !== t.id)} toast={toast} confirmar={confirmar} definirGuarda={definirGuarda}
          voltar={fechar}
          salvar={(a) => {
            setAreas((l) => colocar(l, a));
            if (!area && (t.origem === 'hoje' || !areas.length)) setAjustes((x) => ({ ...x, local: { tipo: 'area', id: a.id } }));
            salvoFechar();
            toast(area ? 'Talhão salvo' : `Talhão "${a.nome}" cadastrado`);
          }}
          apagar={(id) => { setAreas((l) => l.filter((x) => x.id !== id)); salvoFechar(); toast('Talhão apagado'); }}
          verClima={(id) => { setAjustes((x) => ({ ...x, local: { tipo: 'area', id } })); setAba('hoje'); salvoFechar(); }}
        />
      );
    }
    if (t.tipo === 'registro') {
      return (
        <RegistroForm inicial={t.inicial} nova={t.nova} areas={areas} ajustes={ajustes} registros={registros} toast={toast} definirGuarda={definirGuarda}
          voltar={fechar}
          salvar={(r) => {
            setRegistros((l) => colocar(l, r));
            if (t.nova) trocar({ tipo: 'verRegistro', id: r.id }); else salvoFechar();
            toast('Aplicação salva');
          }}
        />
      );
    }
    if (t.tipo === 'verRegistro') {
      const r = registros.find((x) => x.id === t.id);
      if (!r) return null;
      return (
        <RegistroVer r={r} ajustes={ajustes} voltar={fechar} imprimir={imprimir} confirmar={confirmar}
          editar={(x) => abrir({ tipo: 'registro', inicial: x, nova: false })}
          duplicar={(x) => abrir({ tipo: 'registro', inicial: duplicarRegistro(x), nova: true })}
          apagar={(id) => { setRegistros((l) => l.filter((x) => x.id !== id)); salvoFechar(); toast('Registro apagado'); }}
        />
      );
    }
    if (t.tipo === 'relatorio') {
      return <RelatorioTela registros={registros} ano={t.ano} mes={t.mes} ajustes={ajustes} voltar={fechar} imprimir={imprimir} mudarMes={(ano, mes) => trocar({ tipo: 'relatorio', ano, mes })} />;
    }
    return null;
  }

  const comum = { areas, ajustes, setAjustes, toast, confirmar, irPara: setAba };

  return (
    <>
      <div className="app">
        <header className="cabecalho">
          <img src="/logo.svg" alt="" width="30" height="30" />
          <span className="marca">DroneLog</span>
          <span className="marca-sub">pulverização com drone</span>
        </header>
        <main className="conteudo" key={aba}>
          {aba === 'hoje' && <Hoje {...comum} novaArea={novaArea} />}
          {aba === 'areas' && <Areas {...comum} setAreas={setAreas} abrirArea={abrirArea} novaArea={novaArea} />}
          {aba === 'calda' && <Calda {...comum} registros={registros} registrar={novaAplicacao} />}
          {aba === 'caderno' && (
            <Caderno registros={registros} novaAplicacao={() => novaAplicacao()} verRegistro={(id) => abrir({ tipo: 'verRegistro', id })}
              verRelatorio={(ano, mes) => abrir({ tipo: 'relatorio', ano, mes })} />
          )}
          {aba === 'ajustes' && <Ajustes {...comum} setAreas={setAreas} registros={registros} setRegistros={setRegistros} />}
        </main>
        <nav className="abas" aria-label="Seções">
          {ABAS.map((a) => (
            <button key={a.id} type="button" className={aba === a.id ? 'aba on' : 'aba'} aria-current={aba === a.id ? 'page' : undefined} onClick={() => setAba(a.id)}>
              <Icone nome={a.id} tam={24} />
              <span>{a.nome}</span>
            </button>
          ))}
        </nav>
        {pilha.map((t, i) => (
          <div key={i} style={{ display: i === pilha.length - 1 ? 'contents' : 'none' }}>{tela(t)}</div>
        ))}
        {dialogo}
        {aviso && <div key={aviso.id} className={`toast ${aviso.tipo}`} role="status">{aviso.msg}</div>}
      </div>
      {folha && createPortal(folha.el, document.getElementById('impressao'))}
    </>
  );
}
