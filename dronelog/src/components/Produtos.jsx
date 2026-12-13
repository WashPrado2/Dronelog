// Lista de produtos da calda (marca comercial, dose, unidade, formulação). Usada na Calda e no Caderno.
import React from 'react';
import { Icone, Numero } from './ui.jsx';
import { LISTA_UNIDADES, FORMULACOES, fmtQtd, lerNumero } from '../lib/calda.js';

export const produtoVazio = () => ({ nome: '', dose: '', unidade: 'L/ha', formulacao: '' });

/** Produtos já usados (para completar ao digitar). */
export function produtosConhecidos(...listas) {
  const mapa = new Map();
  for (const lista of listas) for (const p of lista || []) if (p?.nome?.trim()) mapa.set(p.nome.trim().toLowerCase(), p);
  return [...mapa.values()];
}

export default function Produtos({ produtos, mudar, areaHa, conhecidos = [], mostrarTotal = true }) {
  const lista = produtos?.length ? produtos : [produtoVazio()];
  const alterar = (i, campo, v) => {
    const novo = lista.map((p, j) => (j === i ? { ...p, [campo]: v } : p));
    // escolheu um produto já usado: traz unidade, formulação e a última dose
    if (campo === 'nome') {
      const k = conhecidos.find((c) => c.nome.trim().toLowerCase() === v.trim().toLowerCase());
      if (k && !lista[i].dose) novo[i] = { ...novo[i], dose: k.dose, unidade: k.unidade || 'L/ha', formulacao: k.formulacao || '' };
    }
    mudar(novo);
  };
  return (
    <div className="produtos">
      <datalist id="dl-produtos">{conhecidos.map((c) => <option key={c.nome} value={c.nome} />)}</datalist>
      {lista.map((p, i) => (
        <div className="produto" key={i}>
          <div className="produto-topo">
            <span className="produto-n">{i + 1}</span>
            <input type="text" className="produto-nome" value={p.nome} onChange={(e) => alterar(i, 'nome', e.target.value)} placeholder="Marca comercial" list="dl-produtos" aria-label={`Produto ${i + 1}: marca comercial`} />
            <button type="button" className="icone-btn" aria-label={`Tirar produto ${i + 1}`} onClick={() => mudar(lista.filter((_, j) => j !== i))}><Icone nome="lixo" tam={20} /></button>
          </div>
          <div className="produto-dose">
            <Numero valor={p.dose} mudar={(v) => alterar(i, 'dose', v)} placeholder="Dose" aria-label={`Produto ${i + 1}: dose`} />
            <select value={p.unidade} onChange={(e) => alterar(i, 'unidade', e.target.value)} aria-label={`Produto ${i + 1}: unidade`}>
              {LISTA_UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
            <select value={p.formulacao || ''} onChange={(e) => alterar(i, 'formulacao', e.target.value)} aria-label={`Produto ${i + 1}: formulação`} className="produto-form">
              {FORMULACOES.map((f) => <option key={f.id} value={f.id}>{f.id ? f.nome : 'Formulação?'}</option>)}
            </select>
          </div>
          {mostrarTotal && lerNumero(p.dose) > 0 && lerNumero(areaHa) > 0 && (
            <div className="produto-total">Total na área: <b>{fmtQtd(lerNumero(p.dose) * lerNumero(areaHa), p.unidade)}</b></div>
          )}
        </div>
      ))}
      <button type="button" className="btn sec" onClick={() => mudar([...lista, produtoVazio()])}><Icone nome="mais" tam={20} /><span>Mais um produto</span></button>
    </div>
  );
}
