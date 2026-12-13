import { describe, it, expect } from 'vitest';
import { deltaT, bulboUmido, avaliarHora, avaliarHoras, janelas, proximaJanela, porDia, fatorVento, rumo, rumoDeriva, mediaDoPeriodo, BOM, ATENCAO, NAO, horasDoOpenMeteo } from '../src/lib/janela.js';
import { areaHa, centro, perimetro, fmtDMS, lerLatLon } from '../src/lib/geo.js';
import { lerKml, lerGeoJson, gerarKml } from '../src/lib/kml.js';
import { calcularCalda, fmtQtd } from '../src/lib/calda.js';
import { camposFaltando, registroCompleto, relatorioMensal, relatorioPendente, gerarCsv, duracaoH } from '../src/lib/registro.js';
import { lerCopia, montarCopia, juntarPorId, completarAjustes } from '../src/lib/store.js';

const boaHora = { temp: 24, ur: 70, vento10: 9, rajada10: 14, dir: 90, chuva: 0, prob: 0, codigo: 1, temp80: 23 };

describe('Delta T', () => {
  it('bate com o exemplo de Stull (20 °C e 50% → bulbo úmido 13,7 °C)', () => {
    expect(bulboUmido(20, 50)).toBeCloseTo(13.7, 1);
    expect(deltaT(20, 50)).toBeCloseTo(6.3, 1);
  });
  it('ar quente e seco tem Delta T alto; ar saturado, perto de zero', () => {
    expect(deltaT(34, 30)).toBeGreaterThan(10);
    expect(deltaT(18, 98)).toBeLessThan(1);
    expect(deltaT(null, 50)).toBeNull();
  });
});

describe('vento', () => {
  it('estima o vento na altura do voo (3 m ≈ 74% do vento a 10 m)', () => {
    expect(fatorVento(3)).toBeCloseTo(0.739, 2);
    expect(fatorVento(10)).toBeCloseTo(1, 5);
  });
  it('rumo e para onde vai a deriva', () => {
    expect(rumo(0)).toBe('N');
    expect(rumo(44)).toBe('NE');
    expect(rumo(270)).toBe('O');
    expect(rumo(359)).toBe('N');
    expect(rumoDeriva(45)).toBe('SO');
  });
});

describe('avaliação de cada hora', () => {
  it('manhã fresca com vento moderado: bom', () => {
    const r = avaliarHora(boaHora, [{ chuva: 0, prob: 0 }, { chuva: 0, prob: 5 }, { chuva: 0, prob: 5 }]);
    expect(r.nivel).toBe(BOM);
    expect(r.motivos).toEqual([]);
  });
  it('tarde quente e seca: não aplicar, com os motivos', () => {
    const r = avaliarHora({ ...boaHora, temp: 33, ur: 35 });
    expect(r.nivel).toBe(NAO);
    const fatores = r.motivos.map((m) => m.fator);
    expect(fatores).toContain('temp');
    expect(fatores).toContain('ur');
    expect(fatores).toContain('deltaT');
    expect(r.motivos[0].nivel).toBe(NAO);
  });
  it('vento forte é "não"; um pouco acima do ideal é "atenção"; calmaria é "atenção"', () => {
    expect(avaliarHora({ ...boaHora, vento10: 25, rajada10: 26 }).nivel).toBe(NAO); // ~18 km/h no voo
    expect(avaliarHora({ ...boaHora, vento10: 16, rajada10: 20 }).nivel).toBe(ATENCAO); // ~12 km/h
    const calmo = avaliarHora({ ...boaHora, vento10: 2, rajada10: 3 });
    expect(calmo.nivel).toBe(ATENCAO);
    expect(calmo.motivos[0].fator).toBe('vento');
  });
  it('chuva agora ou logo depois de aplicar', () => {
    expect(avaliarHora({ ...boaHora, chuva: 1.2, codigo: 63 }).nivel).toBe(NAO);
    const depois = avaliarHora(boaHora, [{ chuva: 0, prob: 10 }, { chuva: 2, prob: 80 }]);
    expect(depois.nivel).toBe(NAO);
    expect(depois.motivos[0].texto).toMatch(/lavar/);
    expect(avaliarHora(boaHora, [{ chuva: 0, prob: 10 }, { chuva: 0, prob: 45 }]).nivel).toBe(ATENCAO);
    // chuva 3 h depois não conta quando o limite é 2 h
    expect(avaliarHora(boaHora, [{}, {}, {}, { chuva: 3, prob: 90 }]).nivel).toBe(BOM);
  });
  it('inversão térmica com pouco vento', () => {
    const r = avaliarHora({ ...boaHora, vento10: 5, rajada10: 6, temp: 19, ur: 85, temp80: 21 });
    expect(r.nivel).toBe(NAO);
    expect(r.motivos.some((m) => m.fator === 'inversao')).toBe(true);
    // com vento bom, o ar mistura: não acusa
    expect(avaliarHora({ ...boaHora, vento10: 13, temp80: 26 }).motivos.some((m) => m.fator === 'inversao')).toBe(false);
  });
  it('limites da pessoa valem', () => {
    expect(avaliarHora({ ...boaHora, temp: 29 }, [], { tempAtencao: 30, tempMax: 32 }).nivel).toBe(BOM);
  });
});

describe('janelas', () => {
  const H = 3600000;
  const base = new Date(2026, 11, 14, 0, 0).getTime();
  const niveis = [2, 2, 2, 2, 2, 1, 0, 0, 0, 1, 2, 2, 2, 2, 2, 2, 2, 0, 0, 1, 1, 2, 2, 2];
  const horas = niveis.map((n, i) => ({ t: base + i * H, nivel: n }));
  it('acha os trechos bons seguidos', () => {
    const j = janelas(horas);
    expect(j.map((x) => [new Date(x.inicio).getHours(), new Date(x.fim).getHours(), x.horas])).toEqual([[6, 9, 3], [17, 19, 2]]);
    expect(janelas(horas, { nivelMax: ATENCAO })[0].horas).toBe(5);
  });
  it('próxima janela a partir de agora', () => {
    expect(new Date(proximaJanela(horas, base + 7.5 * H).inicio).getHours()).toBe(7);
    expect(new Date(proximaJanela(horas, base + 12 * H).inicio).getHours()).toBe(17);
    expect(proximaJanela(horas, base + 22 * H)).toBeNull();
  });
  it('separa por dia', () => {
    const dias = porDia([...horas, { t: base + 24 * H, nivel: 0 }]);
    expect(dias).toHaveLength(2);
    expect(dias[0].boas).toHaveLength(2);
  });
});

describe('Open-Meteo', () => {
  it('lê a resposta e avalia', () => {
    const json = { hourly: { time: [1765620000, 1765623600], temperature_2m: [22, 23], relative_humidity_2m: [80, 75], wind_speed_10m: [10, 11],
      wind_gusts_10m: [15, 16], wind_direction_10m: [90, 100], precipitation: [0, 0], precipitation_probability: [0, 0], weather_code: [1, 1], temperature_80m: [21, 22], is_day: [1, 1] } };
    const h = horasDoOpenMeteo(json);
    expect(h[0]).toMatchObject({ t: 1765620000000, temp: 22, vento10: 10, temp80: 21 });
    expect(avaliarHoras(h)[0].nivel).toBe(BOM);
  });
  it('média do período da aplicação (direção pela média dos vetores)', () => {
    const t0 = new Date(2026, 11, 14, 6).getTime();
    const horas = [0, 1, 2, 3].map((i) => ({ t: t0 + i * 3600000, temp: 20 + i, ur: 80 - i * 5, vento10: 10, dir: i % 2 ? 350 : 10 }));
    const m = mediaDoPeriodo(horas, t0 + 10 * 60000, t0 + 100 * 60000);
    expect(m.temp).toBeCloseTo(21, 5); // 6h, 7h e 8h (a hora cheia mais perto de 7h40)
    expect(Math.min(m.dir, 360 - m.dir)).toBeLessThan(10); // 10°, 350° e 10° dão perto de 3°, não 123°
  });
});

describe('área do talhão', () => {
  // quadrado de ~1 km perto de Campo Grande (MS)
  const lat = -20.5;
  const dLat = 1000 / 111320;
  const dLon = 1000 / (111320 * Math.cos((lat * Math.PI) / 180));
  const q = [[-54.6, lat], [-54.6 + dLon, lat], [-54.6 + dLon, lat + dLat], [-54.6, lat + dLat]];
  it('1 km × 1 km ≈ 100 ha', () => {
    expect(areaHa(q)).toBeGreaterThan(99);
    expect(areaHa(q)).toBeLessThan(101);
    expect(areaHa([...q, q[0]])).toBeCloseTo(areaHa(q), 6); // anel fechado dá o mesmo
    expect(perimetro(q)).toBeGreaterThan(3990);
    expect(perimetro(q)).toBeLessThan(4010);
  });
  it('tira os buracos (sede, reserva)', () => {
    const b = q.map(([x, y]) => [-54.6 + (x + 54.6) / 2 + dLon / 4, lat + (y - lat) / 2 + dLat / 4]);
    expect(areaHa(q, [b])).toBeCloseTo(75, 0);
  });
  it('centro e formatos', () => {
    const c = centro(q);
    expect(c[0]).toBeCloseTo(-54.6 + dLon / 2, 6);
    expect(c[1]).toBeCloseTo(lat + dLat / 2, 6);
    expect(fmtDMS([-54.61623, -20.46543])).toBe('20°27\'55,5"S 54°36\'58,4"O');
    expect(lerLatLon('-20,46543; -54,61623')).toEqual([-54.61623, -20.46543]);
    expect(lerLatLon('-20.46543, -54.61623')).toEqual([-54.61623, -20.46543]);
    expect(lerLatLon('abc')).toBeNull();
  });
});

describe('KML e GeoJSON', () => {
  const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Fazenda</name>
  <Placemark><name><![CDATA[Talhão 1 & 2]]></name><Polygon><outerBoundaryIs><LinearRing><coordinates>
    -54.60,-20.50,0 -54.59,-20.50,0 -54.59,-20.49,0 -54.60,-20.49,0 -54.60,-20.50,0
  </coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>-54.596,-20.496 -54.594,-20.496 -54.594,-20.494 -54.596,-20.496</coordinates></LinearRing></innerBoundaryIs></Polygon></Placemark>
  <Placemark><name>Estrada</name><LineString><coordinates>-54.6,-20.5 -54.5,-20.4</coordinates></LineString></Placemark>
  <Placemark><name>Contorno em linha</name><LineString><coordinates>-54.5,-20.5 -54.49,-20.5 -54.49,-20.49 -54.5,-20.5</coordinates></LineString></Placemark>
  </Document></kml>`;
  it('lê polígonos, buracos e contornos fechados; ignora linhas abertas', () => {
    const r = lerKml(kml);
    expect(r.map((a) => a.nome)).toEqual(['Talhão 1 & 2', 'Contorno em linha']);
    expect(r[0].coords).toHaveLength(4);
    expect(r[0].buracos).toHaveLength(1);
    expect(r[1].coords).toHaveLength(3);
  });
  it('lê KML com prefixo de namespace', () => {
    const r = lerKml('<kml:kml><kml:Placemark><kml:name>A</kml:name><kml:Polygon><kml:outerBoundaryIs><kml:LinearRing><kml:coordinates>1,1 2,1 2,2 1,1</kml:coordinates></kml:LinearRing></kml:outerBoundaryIs></kml:Polygon></kml:Placemark></kml:kml>');
    expect(r).toHaveLength(1);
    expect(r[0].nome).toBe('A');
  });
  it('exporta e lê de volta', () => {
    const areas = lerKml(kml).map((a) => ({ ...a, areaHa: areaHa(a.coords, a.buracos), cultura: 'Soja <precoce>' }));
    const volta = lerKml(gerarKml(areas));
    expect(volta).toHaveLength(2);
    expect(volta[0].nome).toBe('Talhão 1 & 2');
    expect(volta[0].coords[2][0]).toBeCloseTo(-54.59, 6);
    expect(volta[0].buracos).toHaveLength(1);
  });
  it('lê GeoJSON (MultiPolygon vira várias áreas)', () => {
    const gj = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'T5' }, geometry: { type: 'MultiPolygon', coordinates: [
      [[[1, 1], [2, 1], [2, 2], [1, 1]]], [[[3, 3], [4, 3], [4, 4], [3, 3]]]] } }] };
    expect(lerGeoJson(gj).map((a) => a.nome)).toEqual(['T5 (1)', 'T5 (2)']);
  });
});

describe('calda', () => {
  it('tanques, produto por tanque, água e o último tanque', () => {
    const c = calcularCalda({ areaHa: 25, taxa: 10, tanque: 40, rendimento: 10, bateriasPorVoo: 1, precoHa: 80, produtos: [
      { nome: 'Fungicida X', dose: 500, unidade: 'mL/ha', formulacao: 'SC' },
      { nome: 'Óleo', dose: 0.25, unidade: 'L/ha', formulacao: 'ADJ' },
      { nome: 'Inseticida Y', dose: 100, unidade: 'g/ha', formulacao: 'WG' },
    ] });
    expect(c.ok).toBe(true);
    expect(c.volume).toBe(250);
    expect(c.haPorTanque).toBe(4);
    expect(c.cheios).toBe(6);
    expect(c.resto).toBeCloseTo(10, 6);
    expect(c.voos).toBe(7);
    expect(c.produtos[0].porTanque).toBe(2000); // mL
    expect(fmtQtd(c.produtos[0].porTanque, 'mL/ha')).toBe('2 L');
    expect(fmtQtd(c.produtos[0].total, 'mL/ha')).toBe('12,5 L');
    expect(fmtQtd(c.produtos[2].porTanque, 'g/ha')).toBe('400 g');
    expect(c.aguaPorTanque).toBeCloseTo(37, 6); // 40 − 2 L − 1 L
    expect(c.ordemMistura.map((p) => p.formulacao)).toEqual(['WG', 'SC', 'ADJ']);
    expect(c.horas).toBe(2.5);
    expect(c.baterias).toBe(7);
    expect(c.valor).toBe(2000);
  });
  it('conta exata não cria voo extra; falta de dados vira aviso', () => {
    expect(calcularCalda({ areaHa: 8, taxa: 10, tanque: 40 }).voos).toBe(2);
    expect(calcularCalda({ areaHa: 0, taxa: 10, tanque: 40 }).ok).toBe(false);
    expect(calcularCalda({ areaHa: '2,5', taxa: '10', tanque: '20' }).voos).toBe(2);
  });
  it('avisa quando o produto não cabe no tanque', () => {
    const c = calcularCalda({ areaHa: 10, taxa: 5, tanque: 10, produtos: [{ nome: 'A', dose: 6, unidade: 'L/ha' }] });
    expect(c.avisos.join(' ')).toMatch(/passam do tamanho/);
  });
});

describe('caderno', () => {
  const completo = {
    id: 'a', inicio: '2026-11-03T06:10', fim: '2026-11-03T08:40', coords: [[1, 1], [2, 1], [2, 2]], cultura: 'Soja', areaHa: 30,
    tipo: 'agrotoxico', produtos: [{ nome: 'Fungicida X', dose: 0.5, unidade: 'L/ha' }], alturaVoo: 3,
    clima: { temp: 24, ur: 70, vento: 7, dir: 'NE', fonte: 'campo' }, droneNome: 'Drone 1', droneAnac: 'PP-123456', ponta: 'Centrífugo',
    municipio: 'Dourados', uf: 'MS', taxa: 10, receita: '123',
  };
  it('registro completo pelo art. 10', () => {
    expect(camposFaltando(completo)).toEqual([]);
    expect(registroCompleto(completo)).toBe(true);
    expect(duracaoH(completo)).toBeCloseTo(2.5, 6);
  });
  it('lista o que falta', () => {
    const f = camposFaltando({ ...completo, alturaVoo: '', ponta: '', clima: { temp: 24 }, receita: '' });
    expect(f.map((x) => x.item)).toEqual(['VII', 'VIII', 'X', '§2º']);
    expect(registroCompleto({ ...completo, receita: '' })).toBe(true); // receita é "se for o caso"
    expect(camposFaltando({ ...completo, fim: '2026-11-03T05:00' })[0].texto).toMatch(/depois do início/);
  });
  it('relatório mensal junta por município, drone e tipo', () => {
    const regs = [completo, { ...completo, id: 'b', inicio: '2026-11-10T07:00', fim: '2026-11-10T08:00', areaHa: 20, produtos: [{ nome: 'fungicida x', dose: 0.6, unidade: 'L/ha' }] },
      { ...completo, id: 'c', inicio: '2026-12-01T07:00', fim: '2026-12-01T08:00' }];
    const r = relatorioMensal(regs, 2026, 10);
    expect(r.linhas).toHaveLength(1);
    expect(r.linhas[0].area).toBe(50);
    expect(r.linhas[0].horas).toBeCloseTo(3.5, 6);
    expect(r.linhas[0].produtos[0].volume).toBe('27 L');
    expect(r.linhas[0].produtos[0].dose).toBe('0,5 a 0,6 L/ha');
    expect(r.prazo.getDate()).toBe(15);
    expect(r.prazo.getMonth()).toBe(11);
  });
  it('lembra do relatório até o dia 15', () => {
    expect(relatorioPendente([completo], new Date(2026, 11, 10))).toMatchObject({ mes: 10, n: 1 });
    expect(relatorioPendente([completo], new Date(2026, 11, 16))).toBeNull();
    expect(relatorioPendente([{ ...completo, inicio: '2026-12-20T07:00' }], new Date(2027, 0, 5))).toMatchObject({ ano: 2026, mes: 11 });
  });
  it('planilha para Excel', () => {
    const csv = gerarCsv([{ ...completo, obs: 'Vento; virou "forte"' }]);
    expect(csv.startsWith('﻿')).toBe(true);
    const linhas = csv.trim().split('\r\n');
    expect(linhas).toHaveLength(2);
    expect(linhas[1]).toContain('03/11/2026 06:10');
    expect(linhas[1]).toContain('Fungicida X · 0,5 L/ha · 15 L');
    expect(linhas[1]).toContain('"Vento; virou ""forte"""');
  });
});

describe('cópia de segurança', () => {
  it('ida e volta', () => {
    const c = montarCopia({ areas: [{ id: 1 }], registros: [], ajustes: { taxa: 12 } });
    const v = lerCopia(JSON.stringify(c));
    expect(v.areas).toHaveLength(1);
    expect(v.ajustes.taxa).toBe(12);
    expect(v.ajustes.limites.ventoMax).toBe(15);
    expect(() => lerCopia('{"app":"outro"}')).toThrow(/não é uma cópia/);
  });
  it('juntar mantém a versão mais nova', () => {
    const r = juntarPorId([{ id: 1, v: 'a', atualizadoEm: '2026-01-02' }], [{ id: 1, v: 'b', atualizadoEm: '2026-01-01' }, { id: 2 }]);
    expect(r.find((x) => x.id === 1).v).toBe('a');
    expect(r).toHaveLength(2);
  });
  it('ajustes antigos ganham os campos novos', () => {
    expect(completarAjustes({ limites: { ventoMax: 12 } }).limites).toMatchObject({ ventoMax: 12, deltaTMax: 10 });
  });
});

describe('limites digitados', () => {
  it('aceita vírgula e volta ao padrão quando está vazio', async () => {
    const { limitesNumericos } = await import('../src/lib/janela.js');
    expect(limitesNumericos({ ventoMax: '12,5', tempMax: '', urMin: 'abc' })).toMatchObject({ ventoMax: 12.5, tempMax: 30, urMin: 50 });
    expect(avaliarHora({ ...boaHora, vento10: 20, rajada10: 21 }, [], { ventoMax: '14', ventoIdeal: '' }).nivel).toBe(NAO); // ~14,8 km/h no voo
  });
});
