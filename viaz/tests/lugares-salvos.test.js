import { describe, it, expect } from 'vitest';
import { upsertSaved, removeSaved, renameSaved, findSaved, savedOfType, savedAsPlace, matchSaved } from '../src/lib/savedPlaces.js';

const ARENA = { id: 'lug-1', title: 'Arena Cachoeira', subtitle: 'Estádio e arena · Campo Grande - MS', coord: [-54.58424, -20.46349] };
const CASA = { id: 'rua-1', title: 'Avenida Afonso Pena, 1500', subtitle: 'Campo Grande - MS', coord: [-54.62192, -20.46486] };
const OUTRA_CASA = { id: 'rua-2', title: 'Rua 10, 250', subtitle: 'Goiânia - GO', coord: [-49.26222, -16.68533] };

describe('lugares salvos', () => {
  it('salva com nome, Casa e Trabalho, em ordem', () => {
    let l = upsertSaved([], ARENA, 'outro', 'Arena');
    l = upsertSaved(l, CASA, 'casa');
    expect(l.map((s) => [s.tipo, s.nome])).toEqual([['casa', 'Casa'], ['outro', 'Arena']]);
    expect(l[1]).toMatchObject({ title: 'Arena Cachoeira', coord: [-54.58424, -20.46349] });
    // sem nome: usa o nome do lugar
    expect(upsertSaved([], ARENA, 'outro', '  ')[0].nome).toBe('Arena Cachoeira');
  });

  it('só uma Casa: salvar outra troca', () => {
    let l = upsertSaved([], CASA, 'casa');
    l = upsertSaved(l, OUTRA_CASA, 'casa');
    expect(l.filter((s) => s.tipo === 'casa')).toHaveLength(1);
    expect(savedOfType(l, 'casa').title).toBe('Rua 10, 250');
  });

  it('o mesmo ponto não fica repetido; mudar de tipo atualiza', () => {
    let l = upsertSaved([], ARENA, 'outro', 'Arena');
    l = upsertSaved(l, { ...ARENA, coord: [-54.58420, -20.46350] }, 'outro', 'Futebol');
    expect(l).toHaveLength(1);
    expect(l[0].nome).toBe('Futebol');
    const id = l[0].id;
    l = upsertSaved(l, { ...ARENA, salvoId: id }, 'trabalho');
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id, tipo: 'trabalho', nome: 'Trabalho' });
  });

  it('acha pelo ponto, renomeia e tira', () => {
    let l = upsertSaved(upsertSaved([], ARENA, 'outro', 'Arena'), CASA, 'casa');
    expect(findSaved(l, [-54.5842, -20.4635]).nome).toBe('Arena');
    expect(findSaved(l, [-54.60, -20.46])).toBeNull();
    const arena = savedOfType(l, 'outro');
    l = renameSaved(l, arena.id, 'Futebol de quinta');
    expect(savedOfType(l, 'outro').nome).toBe('Futebol de quinta');
    expect(renameSaved(l, savedOfType(l, 'casa').id, 'Outro nome')).toEqual(l); // Casa continua "Casa"
    l = removeSaved(l, arena.id);
    expect(l.map((s) => s.tipo)).toEqual(['casa']);
  });

  it('vira sugestão na busca e combina com o que foi digitado', () => {
    const l = upsertSaved(upsertSaved([], ARENA, 'outro', 'Arena'), CASA, 'casa');
    const p = savedAsPlace(savedOfType(l, 'casa'));
    expect(p).toMatchObject({ title: 'Casa', icon: '🏠', saved: true, coord: CASA.coord });
    expect(p.subtitle).toContain('Afonso Pena');
    expect(matchSaved(l, 'casa').map((x) => x.title)).toEqual(['Casa']);
    expect(matchSaved(l, 'arena cach').map((x) => x.title)).toEqual(['Arena']); // pelo nome do lugar também
    expect(matchSaved(l, 'afonso').map((x) => x.title)).toEqual(['Casa']);
    expect(matchSaved(l, 'padaria')).toEqual([]);
    expect(matchSaved(l, 'c')).toEqual([]);
  });

  it('ignora lugar sem coordenada', () => {
    expect(upsertSaved([], { title: 'x' }, 'casa')).toEqual([]);
    expect(upsertSaved(null, { title: 'x', coord: [NaN, 1] })).toEqual([]);
  });
});
