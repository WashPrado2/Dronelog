// Instruções de manobra em português do Brasil a partir dos passos do OSRM.

const MOD = {
  left: 'à esquerda', right: 'à direita',
  'slight left': 'levemente à esquerda', 'slight right': 'levemente à direita',
  'sharp left': 'acentuadamente à esquerda', 'sharp right': 'acentuadamente à direita',
  straight: 'em frente', uturn: 'retorno',
};

const MASC = new Set(['anel', 'viaduto', 'acesso', 'contorno', 'elevado', 'trevo', 'tunel', 'túnel', 'retorno', 'largo', 'parque',
  'beco', 'caminho', 'eixo', 'ramal', 'corredor', 'boulevard', 'binário', 'binario', 'complexo', 'minianel', 'arco']);

const ORD = ['', '1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª', '8ª', '9ª', '10ª'];
const CARDINAL = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export const cardinal = (b) => CARDINAL[Math.round(((b % 360) + 360) % 360 / 45) % 8];

const HIGHWAY_REF = /^(BR|[A-Z]{2})[- ]?\d{2,3}/i;

/** Nome da via: prefere a sigla de rodovia (BR-163) quando existir. */
export function wayName(step) {
  const name = (step.name || '').trim();
  const ref = (step.ref || '').split(';')[0].trim();
  if (ref && HIGHWAY_REF.test(ref)) return ref.toUpperCase().replace(/^([A-Z]{2})\s?(\d)/, '$1-$2');
  return name || ref || '';
}

/** "na Rua X" / "no Anel Viário" / "na BR-163". */
function em(way) {
  const first = way.split(/\s+/)[0].toLowerCase();
  return (MASC.has(first) ? 'no ' : 'na ') + way;
}
function para(way) {
  const first = way.split(/\s+/)[0].toLowerCase();
  return (MASC.has(first) ? 'para o ' : 'para a ') + way;
}

function towards(step) {
  const d = (step.destinations || '').split(':').pop().split(',').map((s) => s.trim()).filter(Boolean).slice(0, 2).join(', ');
  return d ? ` sentido ${d}` : '';
}

/**
 * Gera { text, icon } para um passo OSRM.
 * icon: left, right, slight-left, slight-right, sharp-left, sharp-right, straight, uturn,
 *       roundabout, arrive, depart, merge-left, merge-right, fork-left, fork-right, ramp-left, ramp-right
 */
export function osrmInstruction(step) {
  const m = step.maneuver || {};
  const type = m.type;
  const mod = m.modifier || 'straight';
  const way = wayName(step);
  const onWay = way ? ` ${em(way)}` : '';
  const toWay = way ? ` ${para(way)}` : '';
  const side = mod.includes('left') ? 'left' : mod.includes('right') ? 'right' : 'straight';
  const sideTxt = side === 'left' ? 'à esquerda' : side === 'right' ? 'à direita' : '';
  const iconFromMod = mod === 'uturn' ? 'uturn' : mod.replace(' ', '-');

  switch (type) {
    case 'depart':
      return { text: `Siga para o ${cardinal(m.bearing_after || 0)}${way ? ' ' + em(way) : ''}`, icon: 'depart' };
    case 'arrive':
      if (side === 'straight') return { text: 'Você chegou ao destino', icon: 'arrive' };
      return { text: `O destino está ${sideTxt}`, icon: 'arrive' };
    case 'turn':
    case 'end of road': {
      if (mod === 'uturn') return { text: `Faça o retorno${toWay}`, icon: 'uturn' };
      if (mod === 'straight') return { text: `Siga em frente${onWay}`, icon: 'straight' };
      const pre = type === 'end of road' ? 'No fim da via, vire' : 'Vire';
      return { text: `${pre} ${MOD[mod] || sideTxt}${onWay}`, icon: iconFromMod };
    }
    case 'new name':
      return { text: `Continue${onWay || ' em frente'}`, icon: 'straight' };
    case 'continue':
      if (mod === 'uturn') return { text: `Faça o retorno${toWay}`, icon: 'uturn' };
      if (mod === 'straight') return { text: `Continue em frente${onWay}`, icon: 'straight' };
      return { text: `Continue ${MOD[mod] || ''}${onWay}`.replace(/\s+/g, ' '), icon: iconFromMod };
    case 'merge':
      return { text: `Entre ${sideTxt ? sideTxt + ' ' : ''}${way ? em(way) : 'na via'}`.replace(/\s+/g, ' ').trim(), icon: side === 'left' ? 'merge-left' : 'merge-right' };
    case 'on ramp':
      return { text: `Pegue o acesso ${sideTxt}${way ? ' ' + para(way) : ''}${towards(step)}`.replace(/\s+/g, ' '), icon: side === 'left' ? 'ramp-left' : 'ramp-right' };
    case 'off ramp': {
      const exit = step.exits ? ` ${String(step.exits).split(';')[0]}` : '';
      return { text: `Pegue a saída${exit} ${sideTxt}${towards(step) || (way ? ' ' + para(way) : '')}`.replace(/\s+/g, ' '), icon: side === 'left' ? 'ramp-left' : 'ramp-right' };
    }
    case 'fork':
      return { text: `Na bifurcação, mantenha-se ${sideTxt || 'em frente'}${onWay}${towards(step)}`, icon: side === 'left' ? 'fork-left' : 'fork-right' };
    case 'roundabout':
    case 'rotary': {
      const n = m.exit;
      const nome = step.rotary_name ? ` ${step.rotary_name}` : '';
      if (n) return { text: `Na rotatória${nome}, pegue a ${ORD[n] || n + 'ª'} saída${toWay}`, icon: 'roundabout', exit: n };
      return { text: `Entre na rotatória${nome}${toWay}`, icon: 'roundabout' };
    }
    case 'roundabout turn':
      return { text: `Na rotatória, vire ${MOD[mod] || sideTxt}${onWay}`, icon: 'roundabout' };
    case 'exit roundabout':
    case 'exit rotary':
      return { text: `Saia da rotatória${toWay}`, icon: 'roundabout' };
    default:
      return { text: `Continue${onWay}`, icon: 'straight' };
  }
}

/** Frase falada antes da manobra: "Em 500 metros, vire à direita na Rua X". */
export function voiceFor(step, distText) {
  const t = step.text || '';
  if (!distText) return t;
  if (step.icon === 'arrive') {
    if (step.waypoint) return `Em ${distText}, você chegará à parada`;
    const side = /esquerda/.test(t) ? ', à esquerda' : /direita/.test(t) ? ', à direita' : '';
    return `Em ${distText}, você chegará ao destino${side}`;
  }
  return `Em ${distText}, ${t.charAt(0).toLowerCase() + t.slice(1)}`;
}

/** "pela BR-163" / "pelo Anel Viário". */
export function pela(way) {
  const first = String(way).split(/\s+/)[0].toLowerCase();
  return (MASC.has(first) ? 'pelo ' : 'pela ') + way;
}
