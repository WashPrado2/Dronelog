// Lugares salvos (Casa, Trabalho e outros). Ficam só no aparelho.
import { haversine } from './geo.js';

export const TIPOS_SALVO = {
  casa: { nome: 'Casa', icon: '🏠' },
  trabalho: { nome: 'Trabalho', icon: '💼' },
  outro: { nome: '', icon: '⭐' },
};
const MAX = 30;
const PERTO_M = 40;

const valido = (p) => p && Array.isArray(p.coord) && p.coord.length === 2 && p.coord.every(Number.isFinite);

/** O lugar salvo naquele ponto (até 40 m), se houver. */
export function findSaved(list, coord) {
  if (!coord || !list?.length) return null;
  return list.find((s) => valido(s) && haversine(s.coord, coord) <= PERTO_M) || null;
}

export function savedOfType(list, tipo) {
  return (list || []).find((s) => s.tipo === tipo) || null;
}

/**
 * Salva (ou troca) um lugar. Casa e Trabalho só existem um de cada: salvar outro substitui.
 * Um lugar no mesmo ponto de outro já salvo é atualizado em vez de repetido.
 */
export function upsertSaved(list, place, tipo = 'outro', nome = '') {
  if (!valido(place)) return list || [];
  const t = TIPOS_SALVO[tipo] ? tipo : 'outro';
  const titulo = String(place.title || '').trim() || 'Lugar salvo';
  const item = {
    id: place.salvoId || `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    tipo: t,
    nome: (t === 'outro' ? String(nome || '').trim() || titulo : TIPOS_SALVO[t].nome).slice(0, 40),
    title: titulo,
    subtitle: place.subtitle || '',
    coord: [Number(place.coord[0].toFixed(6)), Number(place.coord[1].toFixed(6))],
  };
  const resto = (list || []).filter((s) => {
    if (t !== 'outro' && s.tipo === t) return false; // só uma Casa e um Trabalho
    if (place.salvoId && s.id === place.salvoId) return false;
    return !(valido(s) && haversine(s.coord, item.coord) <= PERTO_M);
  });
  const ordem = { casa: 0, trabalho: 1, outro: 2 };
  return [...resto, item].sort((a, b) => ordem[a.tipo] - ordem[b.tipo]).slice(0, MAX);
}

export function removeSaved(list, id) {
  return (list || []).filter((s) => s.id !== id);
}

export function renameSaved(list, id, nome) {
  const n = String(nome || '').trim().slice(0, 40);
  if (!n) return list;
  return (list || []).map((s) => (s.id === id && s.tipo === 'outro' ? { ...s, nome: n } : s));
}

/** Como sugestão no campo de busca (e para ir até lá). */
export function savedAsPlace(s) {
  return {
    id: 'salvo-' + s.id, salvoId: s.id, title: s.nome, icon: TIPOS_SALVO[s.tipo]?.icon || '⭐',
    subtitle: s.nome !== s.title ? [s.title, s.subtitle].filter(Boolean).join(' · ') : s.subtitle || 'Lugar salvo',
    coord: s.coord, saved: true,
  };
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Lugares salvos que combinam com o que foi digitado ("casa", "arena"...). */
export function matchSaved(list, q) {
  const n = norm(q);
  if (n.length < 2) return [];
  return (list || []).filter((s) => {
    const alvo = norm(s.nome) + ' ' + norm(s.title);
    return n.split(/\s+/).every((w) => alvo.split(/\s+/).some((x) => x.startsWith(w)));
  }).map(savedAsPlace);
}
