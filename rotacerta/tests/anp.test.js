import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { readRevendas, aggregate, productCode, parseDate } from '../scripts/atualizar-precos-anp.mjs';
import { matchScore, brandKey, referencePrice } from '../src/services/anp.js';

const MUN = { dados: [[5002704, 'Campo Grande', 'MS', -20.4486, -54.6295, 1], [5003306, 'Coxim', 'MS', -18.5013, -54.751, 0], [1721000, 'Palmas', 'TO', -10.24, -48.3558, 1]] };

async function planilha() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('POSTOS REVENDEDORES');
  ws.addRow(['AGÊNCIA NACIONAL DO PETRÓLEO, GÁS NATURAL E BIOCOMBUSTÍVEIS - ANP']);
  ws.addRow(['LEVANTAMENTO DE PREÇOS DE COMBUSTÍVEIS']);
  ws.addRow([]);
  ws.addRow(['CNPJ', 'RAZÃO', 'FANTASIA', 'ENDEREÇO', 'NÚMERO', 'COMPLEMENTO', 'BAIRRO', 'CEP', 'MUNICÍPIO', 'ESTADO', 'BANDEIRA', 'PRODUTO', 'UNIDADE DE MEDIDA', 'PREÇO DE REVENDA', 'DATA DA COLETA']);
  const r = (cnpj, raz, fan, end, num, mun, uf, band, prod, preco, data) => ws.addRow([cnpj, raz, fan, end, num, '', 'CENTRO', '79000000', mun, uf, band, prod, 'R$ / litro', preco, data]);
  r('01.234.567/0001-01', 'AUTO POSTO TREVO LTDA', 'POSTO TREVO', 'AVENIDA AFONSO PENA', '1500', 'CAMPO GRANDE', 'MS', 'IPIRANGA', 'GASOLINA', 6.19, new Date(Date.UTC(2026, 10, 30)));
  r('01.234.567/0001-01', 'AUTO POSTO TREVO LTDA', 'POSTO TREVO', 'AVENIDA AFONSO PENA', '1500', 'CAMPO GRANDE', 'MS', 'IPIRANGA', 'ETANOL', '4,09', '01/12/2026');
  r('02.000.000/0001-02', 'COMERCIO DE COMBUSTIVEIS BR LTDA', 'POSTO BR CENTRO', 'RUA 14 DE JULHO', '10', 'CAMPO GRANDE', 'MS', 'VIBRA', 'GASOLINA', 6.39, '02/12/2026');
  r('03.000.000/0001-03', 'POSTO COXIM LTDA', 'POSTO COXIM', 'BR 163', 'KM 750', 'COXIM', 'MS', 'BRANCA', 'DIESEL S10', 6.05, '03/12/2026');
  r('03.000.000/0001-03', 'POSTO COXIM LTDA', 'POSTO COXIM', 'BR 163', 'KM 750', 'COXIM', 'MS', 'BRANCA', 'GLP', 110, '03/12/2026');
  r('04.000.000/0001-04', 'POSTO PALMAS LTDA', 'PALMAS SUL', 'AV JK', '1', 'PALMAS', 'TOCANTINS', 'SHELL', 'GASOLINA ADITIVADA', 6.79, '04/12/2026');
  return wb.xlsx.writeBuffer();
}

describe('preços da ANP', () => {
  it('códigos de produto', () => {
    expect(productCode('GASOLINA')).toBe('G');
    expect(productCode('GASOLINA ADITIVADA')).toBe('GA');
    expect(productCode('ETANOL')).toBe('E');
    expect(productCode('DIESEL S10')).toBe('D10');
    expect(productCode('DIESEL')).toBe('D');
    expect(productCode('GLP')).toBeNull();
    expect(parseDate('05/12/2026')).toBe('2026-12-05');
  });

  it('lê a planilha de postos e agrega por cidade e estado', async () => {
    const rows = await readRevendas(Buffer.from(await planilha()));
    expect(rows).toHaveLength(5); // GLP é ignorado
    const { resumo, porUf } = aggregate(rows, MUN);
    expect(resumo.semana).toEqual({ inicio: '2026-11-30', fim: '2026-12-04' });
    const cg = resumo.municipios.find((m) => m.ibge === 5002704);
    expect(cg.p.G.min).toBe(6.19);
    expect(cg.p.G.med).toBeCloseTo(6.29, 3);
    expect(cg.m.G.f).toBe('POSTO TREVO');
    expect(resumo.estados.MS.G.n).toBe(2);
    expect(resumo.estados.TO.GA.med).toBe(6.79); // estado por extenso vira sigla
    expect(porUf.MS).toHaveLength(3);
    const trevo = porUf.MS.find((p) => p.f === 'POSTO TREVO');
    expect(trevo.p).toEqual({ G: 6.19, E: 4.09 });
    expect(trevo.e).toBe('AVENIDA AFONSO PENA, 1500');
  });

  it('casa nomes de cidade escritos de outro jeito pela ANP', () => {
    const mun = { dados: [[4317103, "Sant'Ana do Livramento", 'RS', -30.89, -55.53, 0], [1100015, "Alta Floresta D'Oeste", 'RO', -11.93, -61.99, 0]] };
    const base = { cnpj: '', razao: 'X', fantasia: 'X', endereco: 'R 1', bairro: '', bandeira: '', produto: 'G', preco: 6.5, data: '2026-12-01' };
    const { semDono, totalPostos } = aggregate([
      { ...base, cnpj: '1', municipio: 'SANTANA DO LIVRAMENTO', uf: 'RS' },
      { ...base, cnpj: '2', municipio: 'ALTA FLORESTA DOESTE', uf: 'RO' },
    ], mun);
    expect([...semDono]).toEqual([]);
    expect(totalPostos).toBe(2);
  });

  it('reconhece o mesmo posto no mapa e na ANP', () => {
    const anp = { f: 'POSTO TREVO', r: 'AUTO POSTO TREVO LTDA', b: 'IPIRANGA', e: 'AVENIDA AFONSO PENA, 1500' };
    expect(matchScore({ name: 'Posto Trevo', brand: 'Ipiranga', street: 'Avenida Afonso Pena', number: '1500' }, anp)).toBeGreaterThan(1);
    expect(matchScore({ name: 'Posto Trevo', brand: 'Shell' }, anp)).toBeLessThan(0.6);
    expect(matchScore({ name: 'Auto Posto Estrela', brand: 'Ipiranga' }, anp)).toBeLessThan(0.6);
    expect(brandKey('VIBRA')).toBe('BR');
    expect(brandKey('Petrobras')).toBe('BR');
    expect(brandKey('RAIZEN')).toBe('SHELL');
    expect(brandKey('BRANCA')).toBe('');
  });

  it('preço de referência: cidade > estado > Brasil', () => {
    const resumo = { brasil: { G: { med: 6.3, min: 5.5 } }, estados: { MS: { G: { med: 6.2, min: 5.9 } } }, municipios: [{ ibge: 1, nome: 'X', p: { G: { med: 6.1, min: 6 } } }] };
    expect(referencePrice(resumo, 'G', { ibge: 1, uf: 'MS' }).source).toBe('anp-cidade');
    expect(referencePrice(resumo, 'G', { ibge: 2, uf: 'MS' }).source).toBe('anp-estado');
    expect(referencePrice(resumo, 'G', { ibge: 2, uf: 'TO' }).source).toBe('anp-brasil');
  });
});
