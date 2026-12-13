// Tudo fica guardado no próprio celular (funciona sem internet).
// Para não perder nada ao trocar de aparelho: Ajustes → Baixar cópia de segurança.

import { useEffect, useRef, useState } from 'react';
import { LIMITES_PADRAO } from './janela.js';

export const CHAVES = { areas: 'dl1_areas', registros: 'dl1_registros', ajustes: 'dl1_ajustes', calda: 'dl1_calda' };

export const AJUSTES_PADRAO = {
  operador: { nome: '', documento: '', registroMapa: '', responsavel: '', crea: '' },
  piloto: '',
  drones: [],
  droneAtual: '',
  taxa: 10, // L/ha
  alturaVoo: 3, // m
  limites: { ...LIMITES_PADRAO },
  local: { tipo: 'gps' }, // onde ver o clima: { tipo: 'gps' } ou { tipo: 'area', id }
};

export const novoDrone = () => ({ id: novoId(), nome: '', anac: '', tanque: 40, faixa: 7, rendimento: 10, bateriasPorVoo: 1, ponta: '' });

export function novoId() {
  try { return crypto.randomUUID(); } catch { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
}

export function ler(chave, padrao) {
  try {
    const s = localStorage.getItem(chave);
    return s == null ? padrao : JSON.parse(s);
  } catch { return padrao; }
}

export function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch { return false; }
}

/** Ajustes com os campos novos que versões futuras acrescentarem. */
export function completarAjustes(a) {
  const x = a && typeof a === 'object' ? a : {};
  return {
    ...AJUSTES_PADRAO,
    ...x,
    operador: { ...AJUSTES_PADRAO.operador, ...(x.operador || {}) },
    limites: { ...LIMITES_PADRAO, ...(x.limites || {}) },
    drones: Array.isArray(x.drones) ? x.drones : [],
    local: x.local && typeof x.local === 'object' ? x.local : AJUSTES_PADRAO.local,
  };
}

/** Estado React que se grava sozinho no celular. */
export function useGuardado(chave, padrao, ajustar = (v) => v) {
  const [valor, setValor] = useState(() => ajustar(ler(chave, padrao)));
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) { primeiro.current = false; return; }
    gravar(chave, valor);
  }, [chave, valor]);
  // outra aba do app mudou os dados
  useEffect(() => {
    const onStorage = (e) => { if (e.key === chave && e.newValue) { try { setValor(ajustar(JSON.parse(e.newValue))); } catch { /* */ } } };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return [valor, setValor];
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. */
export function pedirArmazenamentoPersistente() {
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* */ }
}

/** Monta o arquivo de cópia de segurança. */
export function montarCopia({ areas, registros, ajustes }) {
  return { app: 'dronelog', versao: 1, criadoEm: new Date().toISOString(), areas, registros, ajustes };
}

/** Confere e lê uma cópia de segurança. */
export function lerCopia(texto) {
  let obj;
  try { obj = JSON.parse(texto); } catch { throw new Error('Esse arquivo não é uma cópia do DroneLog.'); }
  if (!obj || obj.app !== 'dronelog' || !Array.isArray(obj.areas) || !Array.isArray(obj.registros)) {
    throw new Error('Esse arquivo não é uma cópia do DroneLog.');
  }
  return { areas: obj.areas, registros: obj.registros, ajustes: completarAjustes(obj.ajustes), criadoEm: obj.criadoEm };
}

/** Junta duas listas pelo id (a mais nova de cada item vence). */
export function juntarPorId(atual, novos) {
  const mapa = new Map(atual.map((x) => [x.id, x]));
  for (const n of novos) {
    const a = mapa.get(n.id);
    if (!a || String(n.atualizadoEm || n.criadoEm || '') >= String(a.atualizadoEm || a.criadoEm || '')) mapa.set(n.id, n);
  }
  return [...mapa.values()];
}
