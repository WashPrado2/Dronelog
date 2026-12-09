import { describe, it, expect } from 'vitest';
import { osrmInstruction, wayName, voiceFor } from '../src/services/instructions.js';

const step = (type, modifier, extra = {}) => ({ maneuver: { type, modifier, bearing_after: 0, ...extra.m }, name: '', ref: '', ...extra });

describe('instruções em português', () => {
  it('vira à direita na rua', () => {
    expect(osrmInstruction(step('turn', 'right', { name: 'Rua 14 de Julho' })).text).toBe('Vire à direita na Rua 14 de Julho');
  });
  it('usa artigo masculino', () => {
    expect(osrmInstruction(step('turn', 'left', { name: 'Anel Viário' })).text).toBe('Vire à esquerda no Anel Viário');
  });
  it('prefere sigla de rodovia', () => {
    expect(wayName({ name: 'Rodovia Governador João Ponce de Arruda', ref: 'BR-163;BR-060' })).toBe('BR-163');
    expect(wayName({ name: 'Avenida Afonso Pena', ref: '' })).toBe('Avenida Afonso Pena');
  });
  it('rotatória com saída', () => {
    const r = osrmInstruction(step('roundabout', 'right', { name: 'Avenida Duque de Caxias', m: { exit: 2 } }));
    expect(r.text).toBe('Na rotatória, pegue a 2ª saída para a Avenida Duque de Caxias');
    expect(r.icon).toBe('roundabout');
  });
  it('saída de rodovia com destino', () => {
    const r = osrmInstruction(step('off ramp', 'slight right', { destinations: 'BR-153: Goiânia, Anápolis' }));
    expect(r.text).toBe('Pegue a saída à direita sentido Goiânia, Anápolis');
  });
  it('partida e chegada', () => {
    expect(osrmInstruction(step('depart', null, { ref: 'BR-163', m: { bearing_after: 5 } })).text).toBe('Siga para o norte na BR-163');
    expect(osrmInstruction(step('arrive', 'left')).text).toBe('O destino está à esquerda');
  });
  it('frase falada com distância', () => {
    expect(voiceFor({ text: 'Vire à direita na Rua X', icon: 'right' }, '500 metros')).toBe('Em 500 metros, vire à direita na Rua X');
  });
});

describe('voz', () => {
  it('chegada falada no futuro', async () => {
    const { voiceFor } = await import('../src/services/instructions.js');
    expect(voiceFor({ text: 'O destino está à direita', icon: 'arrive' }, '2 quilômetros')).toBe('Em 2 quilômetros, você chegará ao destino, à direita');
  });
  it('distâncias faladas arredondadas', async () => {
    const { speakDist } = await import('../src/lib/format.js');
    expect(speakDist(1900)).toBe('2 quilômetros');
    expect(speakDist(1400)).toBe('1,5 quilômetros');
    expect(speakDist(980)).toBe('1 quilômetro');
    expect(speakDist(430)).toBe('450 metros');
    expect(speakDist(23400)).toBe('23 quilômetros');
  });
});
