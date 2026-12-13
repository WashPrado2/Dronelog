// Tela "Calda": quantos tanques, quanto de cada produto por tanque, ordem de mistura, tempo, baterias e valor.
import React, { useMemo } from 'react';
import { Campo, Numero, Escolha, Botao, Aviso, Cartao, Icone } from './ui.jsx';
import Produtos, { produtosConhecidos } from './Produtos.jsx';
import { calcularCalda, fmtQtd, fmtN, nomeFormulacao, lerNumero } from '../lib/calda.js';
import { CHAVES, useGuardado } from '../lib/store.js';

export default function Calda({ areas, ajustes, registros, registrar, irPara }) {
  const drones = ajustes.drones || [];
  const [c, setC] = useGuardado(CHAVES.calda, { areaId: '', areaHa: '', taxa: '', droneId: '', tanque: '', produtos: [], precoHa: '' });
  const drone = drones.find((d) => d.id === (c.droneId || ajustes.droneAtual)) || drones[0] || null;
  const taxa = c.taxa !== '' ? c.taxa : String(ajustes.taxa ?? 10);
  const tanque = c.tanque !== '' ? c.tanque : String(drone?.tanque ?? '');
  const area = areas.find((a) => a.id === c.areaId);
  const mudar = (campo) => (v) => setC((x) => ({ ...x, [campo]: v }));

  const escolherArea = (id) => {
    const a = areas.find((x) => x.id === id);
    setC((x) => ({ ...x, areaId: id, areaHa: a ? String(Math.round(a.areaHa * 100) / 100).replace('.', ',') : x.areaHa }));
  };
  const escolherDrone = (id) => {
    const d = drones.find((x) => x.id === id);
    setC((x) => ({ ...x, droneId: id, tanque: d ? String(d.tanque ?? '') : x.tanque }));
  };

  const r = useMemo(() => calcularCalda({
    areaHa: c.areaHa, taxa, tanque, produtos: c.produtos,
    rendimento: drone?.rendimento, bateriasPorVoo: drone?.bateriasPorVoo, precoHa: c.precoHa,
  }), [c, taxa, tanque, drone]);

  const conhecidos = useMemo(() => produtosConhecidos(...registros.map((x) => x.produtos)), [registros]);
  const temProduto = r.ok && r.produtos.length > 0;

  return (
    <div className="calda">
      <div className="topo-secao"><div><h2>Calda</h2><p className="muted">Quanto colocar em cada tanque do drone.</p></div></div>

      <Cartao>
        <div className="duas">
          <Campo rotulo="Talhão">
            <Escolha valor={c.areaId} mudar={escolherArea} opcoes={[{ valor: '', nome: areas.length ? 'Digitar a área' : 'Sem talhão cadastrado' }, ...areas.map((a) => ({ valor: a.id, nome: `${a.nome} (${fmtN(a.areaHa, 1)} ha)` }))]} />
          </Campo>
          <Campo rotulo="Área a aplicar"><Numero valor={c.areaHa} mudar={(v) => setC((x) => ({ ...x, areaHa: v }))} sufixo="ha" placeholder="0" /></Campo>
        </div>
        <div className="duas">
          <Campo rotulo="Taxa de aplicação" dica="Volume de calda por hectare"><Numero valor={taxa} mudar={mudar('taxa')} sufixo="L/ha" /></Campo>
          <Campo rotulo="Tanque do drone" dica={drone ? drone.nome || 'Drone cadastrado' : 'Cadastre em Ajustes'}><Numero valor={tanque} mudar={mudar('tanque')} sufixo="L" /></Campo>
        </div>
        {drones.length > 1 && (
          <Campo rotulo="Drone"><Escolha valor={drone?.id || ''} mudar={escolherDrone} opcoes={drones.map((d) => ({ valor: d.id, nome: `${d.nome || 'Drone'} · ${d.tanque} L` }))} /></Campo>
        )}
        <h4>Produtos</h4>
        <Produtos produtos={c.produtos} mudar={mudar('produtos')} areaHa={c.areaHa} conhecidos={conhecidos} />
        <Campo rotulo="Preço do serviço (opcional)" dica="Para saber quanto cobrar nesta área"><Numero valor={c.precoHa} mudar={mudar('precoHa')} sufixo="R$/ha" /></Campo>
      </Cartao>

      {!r.ok && <Aviso>{r.erros.join(' ')}</Aviso>}

      {r.ok && (
        <>
          <div className="numeros">
            <div><b>{r.voos}</b><span>{r.voos === 1 ? 'tanque (voo)' : 'tanques (voos)'}</span></div>
            <div><b>{fmtN(r.volume, 1)}<small> L</small></b><span>de calda</span></div>
            <div><b>{fmtN(r.haPorTanque, 2)}<small> ha</small></b><span>por tanque</span></div>
            <div><b>{r.horas != null ? horas(r.horas) : '—'}</b><span>{r.horas != null ? `de voo · ${r.baterias} ${r.baterias === 1 ? 'bateria' : 'baterias'}` : 'informe o rendimento em Ajustes'}</span></div>
          </div>

          {r.avisos.map((a) => <Aviso key={a} tipo="erro">{a}</Aviso>)}

          {r.cheios > 0 && (
            <Tanque titulo={`Em cada tanque cheio (${fmtN(r.tanque, 1)} L)`} litros={r.tanque} agua={r.aguaPorTanque} temProduto={temProduto}
              sub={`${r.cheios} ${r.cheios === 1 ? 'tanque cheio cobre' : 'tanques cheios, cada um cobre'} ${fmtN(r.haPorTanque, 2)} ha.`}
              itens={r.ordemMistura.map((p) => ({ p, qtd: p.porTanque }))} />
          )}
          {r.resto > 0 && (
            <Tanque titulo={r.cheios > 0 ? `Último tanque: ${fmtN(r.resto, 1)} L` : `Um tanque de ${fmtN(r.resto, 1)} L`} litros={r.resto} agua={r.aguaNoResto} temProduto={temProduto}
              sub={r.cheios > 0 ? `Cobre os ${fmtN(r.haResto, 2)} ha que sobram.` : `Cobre a área toda (${fmtN(r.haResto, 2)} ha).`}
              itens={r.ordemMistura.map((p) => ({ p, qtd: p.noResto }))} />
          )}

          {temProduto && (
            <Cartao>
              <h3>Total para a área toda</h3>
              <ul className="mistura simples">
                {r.produtos.map((p) => <li key={p.idx}><span>{p.nome || `Produto ${p.idx + 1}`} · {fmtN(p.dose, 3)} {p.unidade}</span><b>{fmtQtd(p.total, p.unidade)}</b></li>)}
              </ul>
              <p className="muted small">
                <Icone nome="alerta" tam={16} /> A ordem segue a formulação (sólidos, suspensões, emulsões, solúveis, adjuvantes). Vale sempre o que diz a bula.
                Em calda concentrada de drone, faça antes o teste da garrafa (misture um pouco num pote e veja se não talha nem decanta).
              </p>
            </Cartao>
          )}

          {r.valor != null && (
            <Cartao className="valor">
              <span>Valor do serviço</span>
              <b>{r.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
              <small>{fmtN(r.areaHa, 2)} ha × {lerNumero(c.precoHa).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small>
            </Cartao>
          )}

          <div className="linha-btns fim">
            {!drones.length && <Botao icone="drone" onClick={() => irPara('ajustes')}>Cadastrar drone</Botao>}
            <Botao tipo="pri" icone="caderno" onClick={() => registrar({
              areaId: area?.id, areaHa: c.areaHa, taxa, produtos: c.produtos.filter((p) => p.nome?.trim()), droneId: drone?.id,
            })}>Registrar no caderno</Botao>
          </div>
        </>
      )}
    </div>
  );
}

/** Um tanque: água pela metade, produtos na ordem de mistura, completar com água. */
function Tanque({ titulo, sub, litros, itens, agua, temProduto }) {
  return (
    <Cartao className="tanque">
      <h3>{titulo}</h3>
      <p className="muted">{sub}</p>
      {temProduto ? (
        <ol className="mistura">
          <li className="agua"><span>Água (metade, antes dos produtos)</span><b>≈ {fmtN(litros / 2, 1)} L</b></li>
          {itens.map(({ p, qtd }) => (
            <li key={p.idx}>
              <span>{p.nome || `Produto ${p.idx + 1}`}<small>{nomeFormulacao(p.formulacao)}</small></span>
              <b>{fmtQtd(qtd, p.unidade)}</b>
            </li>
          ))}
          <li className="agua"><span>Complete com água até {fmtN(litros, 1)} L</span><b>≈ {fmtN(Math.max(0, agua), 1)} L de água no total</b></li>
        </ol>
      ) : <p>Coloque os produtos acima para ver as quantidades por tanque.</p>}
    </Cartao>
  );
}

function horas(h) {
  const min = Math.round(h * 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`;
}
