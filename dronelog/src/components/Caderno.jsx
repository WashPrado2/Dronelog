// Tela "Caderno": aplicações do mês, aviso do relatório mensal, ver/imprimir/duplicar cada registro.
import React, { useMemo, useState } from 'react';
import { Botao, Icone, Vazio, Aviso, TelaCheia } from './ui.jsx';
import { FolhaRegistro, FolhaRelatorio } from './Folhas.jsx';
import { doMes, duracaoH, relatorioMensal, relatorioPendente, registroCompleto, camposFaltando, MESES, mesAno, fmtData, fmtHora, gerarCsv, paraCampoDataHora } from '../lib/registro.js';
import { fmtN, lerNumero } from '../lib/calda.js';
import { novoId } from '../lib/store.js';
import { salvarArquivo } from '../services/arquivos.js';

export default function Caderno({ registros, novaAplicacao, verRegistro, verRelatorio }) {
  const hoje = new Date();
  const [mes, setMes] = useState({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
  const lista = useMemo(() => doMes(registros, mes.ano, mes.mes).reverse(), [registros, mes]);
  const pendente = relatorioPendente(registros, hoje);
  const area = lista.reduce((s, r) => s + lerNumero(r.areaHa), 0);
  const horas = lista.reduce((s, r) => s + duracaoH(r), 0);
  const andar = (d) => setMes(({ ano, mes: m }) => { const x = new Date(ano, m + d, 1); return { ano: x.getFullYear(), mes: x.getMonth() }; });

  return (
    <div className="caderno">
      <div className="topo-secao">
        <div><h2>Caderno</h2><p className="muted">Registro de cada aplicação, como pede a Portaria MAPA 298/2021.</p></div>
      </div>

      {pendente && (
        <button type="button" className="aviso-relatorio" onClick={() => verRelatorio(pendente.ano, pendente.mes)}>
          <Icone nome="relogio" />
          <span><b>Relatório de {MESES[pendente.mes]}: enviar no SIPEAGRO até {fmtData(pendente.prazo)}</b>
            <small>{pendente.n} {pendente.n === 1 ? 'aplicação' : 'aplicações'} no mês. Toque para ver o relatório pronto.</small></span>
        </button>
      )}

      <div className="linha-btns">
        <Botao tipo="pri" icone="mais" onClick={novaAplicacao}>Nova aplicação</Botao>
        <Botao icone="imprimir" onClick={() => verRelatorio(mes.ano, mes.mes)}>Relatório do mês</Botao>
      </div>

      <div className="mes-nav">
        <button type="button" className="icone-btn" onClick={() => andar(-1)} aria-label="Mês anterior"><Icone nome="voltar" /></button>
        <div><b>{mesAno(mes.ano, mes.mes)}</b><span>{lista.length ? `${lista.length} ${lista.length === 1 ? 'aplicação' : 'aplicações'} · ${fmtN(area, 1)} ha · ${fmtN(horas, 1)} h` : 'nenhuma aplicação'}</span></div>
        <button type="button" className="icone-btn" onClick={() => andar(1)} aria-label="Próximo mês"><Icone nome="voltar" style={{ transform: 'scaleX(-1)' }} /></button>
      </div>

      {!registros.length && (
        <Vazio icone="caderno" titulo="Nenhuma aplicação registrada">
          <p>Registre cada voo de pulverização: data e hora, talhão, produtos, clima, drone e ponta. O app monta a folha para imprimir e o relatório do mês para o SIPEAGRO.</p>
        </Vazio>
      )}

      <ul className="lista-registros">
        {lista.map((r) => {
          const ok = registroCompleto(r);
          const falta = camposFaltando(r).filter((x) => x.obrigatorio).length;
          return (
            <li key={r.id}>
              <button type="button" className="item-registro" onClick={() => verRegistro(r.id)}>
                <span className="ir-data"><b>{r.inicio ? new Date(r.inicio).getDate() : '?'}</b><small>{r.inicio ? fmtHora(r.inicio) : ''}</small></span>
                <span className="ir-texto">
                  <b>{[r.areaNome, r.fazenda].filter(Boolean).join(' · ') || 'Sem talhão'}</b>
                  <span>{[r.cultura, `${fmtN(lerNumero(r.areaHa), 1)} ha`, (r.produtos || []).map((p) => p.nome).filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</span>
                </span>
                <span className={`selo ${ok ? 'ok' : 'falta'}`}>{ok ? 'Completo' : `Falta ${falta}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Ver um registro (a mesma folha que vai para o papel) com editar, imprimir, duplicar e apagar. */
export function RegistroVer({ r, ajustes, voltar, editar, duplicar, apagar, imprimir, confirmar }) {
  const faltando = camposFaltando(r).filter((x) => x.obrigatorio);
  async function remover() {
    if (await confirmar('Apagar este registro de aplicação? Não dá para desfazer.', { sim: 'Apagar', perigo: true })) apagar(r.id);
  }
  return (
    <TelaCheia
      titulo="Aplicação"
      voltar={voltar}
      acoes={<>
        <button type="button" className="icone-btn" aria-label="Duplicar" title="Duplicar (mesmos produtos, outro talhão ou dia)" onClick={() => duplicar(r)}><Icone nome="copiar" /></button>
        <button type="button" className="icone-btn" aria-label="Apagar" onClick={remover}><Icone nome="lixo" /></button>
      </>}
      rodape={<>
        <Botao icone="lapis" onClick={() => editar(r)}>Editar</Botao>
        <Botao tipo="pri" icone="imprimir" onClick={() => imprimir(<FolhaRegistro r={r} ajustes={ajustes} />, `aplicacao-${(r.inicio || '').slice(0, 10)}`)}>Imprimir / PDF</Botao>
      </>}
    >
      {faltando.length > 0 && <Aviso tipo="atencao">Falta para ficar completo: {faltando.map((x) => x.texto).join('; ')}.</Aviso>}
      <div className="papel-tela"><FolhaRegistro r={r} ajustes={ajustes} larguraMapa={Math.max(260, Math.min(680, window.innerWidth - 62))} /></div>
    </TelaCheia>
  );
}

/** Relatório mensal (art. 11) na tela, com imprimir e planilha. */
export function RelatorioTela({ registros, ano, mes, ajustes, voltar, imprimir, mudarMes }) {
  const rel = useMemo(() => relatorioMensal(registros, ano, mes), [registros, ano, mes]);
  const andar = (d) => { const x = new Date(ano, mes + d, 1); mudarMes(x.getFullYear(), x.getMonth()); };
  const csv = () => salvarArquivo(`aplicacoes-${ano}-${String(mes + 1).padStart(2, '0')}.csv`, gerarCsv(rel.registros), 'text/csv;charset=utf-8', { compartilhar: true });
  return (
    <TelaCheia
      titulo="Relatório mensal"
      voltar={voltar}
      rodape={<>
        <Botao icone="baixar" onClick={csv} disabled={!rel.registros.length}>Planilha</Botao>
        <Botao tipo="pri" icone="imprimir" onClick={() => imprimir(<FolhaRelatorio rel={rel} ajustes={ajustes} />, `relatorio-${ano}-${String(mes + 1).padStart(2, '0')}`)}>Imprimir / PDF</Botao>
      </>}
    >
      <div className="mes-nav">
        <button type="button" className="icone-btn" onClick={() => andar(-1)} aria-label="Mês anterior"><Icone nome="voltar" /></button>
        <div><b>{mesAno(ano, mes)}</b><span>enviar no SIPEAGRO até {fmtData(rel.prazo)}</span></div>
        <button type="button" className="icone-btn" onClick={() => andar(1)} aria-label="Próximo mês"><Icone nome="voltar" style={{ transform: 'scaleX(-1)' }} /></button>
      </div>
      {rel.registros.some((r) => !registroCompleto(r)) && <Aviso tipo="atencao">Há aplicações incompletas neste mês. Confira antes de enviar.</Aviso>}
      <div className="papel-tela"><FolhaRelatorio rel={rel} ajustes={ajustes} /></div>
    </TelaCheia>
  );
}

/** Cópia de um registro para outro voo (mesmos produtos e drone; data de agora). */
export function duplicarRegistro(r) {
  const agora = new Date();
  return { ...r, id: novoId(), inicio: paraCampoDataHora(agora), fim: '', criadoEm: undefined, atualizadoEm: undefined, clima: { temp: '', ur: '', vento: '', dir: '', fonte: '' }, checklist: { ...r.checklist } };
}
