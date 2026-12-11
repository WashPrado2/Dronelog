import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseMapLink, extractUrls, isShortMapLink, isMapLink, googleMapsSearchUrl } from '../src/lib/placeLinks.js';
import { searchPlaces } from '../src/services/geocoding.js';

const near = (c, lon, lat) => Math.abs(c[0] - lon) < 1e-6 && Math.abs(c[1] - lat) < 1e-6;

describe('links de mapas colados na busca', () => {
  it('Google Maps (link completo): usa o alfinete exato e o nome do lugar', () => {
    const r = parseMapLink('https://www.google.com/maps/place/Arena+Cachoeira/@-16.6869,-49.2648,17z/data=!3m1!4b1!4m6!3m5!1s0x935ef1:0x1!8m2!3d-16.6871!4d-49.2622!16s%2Fg%2F11');
    expect(near(r.coord, -49.2622, -16.6871)).toBe(true);
    expect(r.name).toBe('Arena Cachoeira');
  });
  it('localização do WhatsApp, busca da API do Google, geo:, Apple Mapas e Waze', () => {
    expect(near(parseMapLink('https://maps.google.com/maps?q=-16.6869%2C-49.2648&z=17&hl=pt-BR').coord, -49.2648, -16.6869)).toBe(true);
    expect(near(parseMapLink('https://www.google.com/maps/search/?api=1&query=-16.68,-49.26').coord, -49.26, -16.68)).toBe(true);
    const g = parseMapLink('geo:-16.68,-49.26?q=-16.68,-49.26(Arena)');
    expect(near(g.coord, -49.26, -16.68)).toBe(true);
    expect(g.name).toBe('Arena');
    expect(near(parseMapLink('https://maps.apple.com/?ll=-16.68,-49.26&q=Arena').coord, -49.26, -16.68)).toBe(true);
    const a = parseMapLink('https://maps.apple.com/place?coordinate=-16.68,-49.26&name=Arena%20X');
    expect(near(a.coord, -49.26, -16.68)).toBe(true);
    expect(a.name).toBe('Arena X');
    expect(near(parseMapLink('https://waze.com/ul?ll=-16.68%2C-49.26&navigate=yes').coord, -49.26, -16.68)).toBe(true);
    expect(near(parseMapLink('https://www.waze.com/live-map/directions?to=ll.-16.68%2C-49.26').coord, -49.26, -16.68)).toBe(true);
  });
  it('link do Google só com o endereço: devolve o texto para procurar', () => {
    const r = parseMapLink('https://maps.google.com/?q=Arena+Cachoeira,+R.+10,+123+-+Setor+Sul,+Goi%C3%A2nia+-+GO&ftid=0x1:0x2');
    expect(r.coord).toBeNull();
    expect(r.name).toBe('Arena Cachoeira');
    expect(r.query).toContain('Goiânia - GO');
  });
  it('reconhece links curtos e tira o link do texto colado', () => {
    expect(isShortMapLink('https://maps.app.goo.gl/AbCd123')).toBe(true);
    expect(isShortMapLink('https://www.google.com/maps/place/X')).toBe(false);
    expect(extractUrls('Arena Cachoeira\nhttps://maps.app.goo.gl/AbCd?g_st=iw')).toEqual(['https://maps.app.goo.gl/AbCd?g_st=iw']);
    expect(isMapLink('https://exemplo.com/x')).toBe(false);
    expect(googleMapsSearchUrl('arena cachoeira', [-49.26, -16.68])).toBe('https://www.google.com/maps/search/arena%20cachoeira/@-16.6800,-49.2600,13z');
  });
});

describe('busca de lugares', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('link curto colado: abre o link e usa o nome da primeira linha', async () => {
    vi.stubGlobal('location', { protocol: 'https:', hostname: 'viaz.test' });
    const fetchMock = vi.fn(async (url) => {
      if (String(url).startsWith('/api/link')) return new Response(JSON.stringify({ url: 'https://www.google.com/maps/place/Arena+Cachoeira/@-16.6,-49.2,17z/data=!3d-16.6111!4d-49.2222' }), { status: 200, headers: { 'content-type': 'application/json' } });
      throw new Error('inesperado: ' + url);
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await searchPlaces('Arena Cachoeira\nhttps://maps.app.goo.gl/AbCd?g_st=iw');
    expect(r).toHaveLength(1);
    expect(r[0].title).toBe('Arena Cachoeira');
    expect(near(r[0].coord, -49.2222, -16.6111)).toBe(true);
    expect(String(fetchMock.mock.calls[0][0])).toContain(encodeURIComponent('https://maps.app.goo.gl/AbCd?g_st=iw'));
  });

  it('link sem coordenada: procura pelo endereço que veio no link', async () => {
    vi.stubGlobal('location', { protocol: 'https:', hostname: 'viaz.test' });
    const calls = [];
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      calls.push(String(url));
      if (String(url).startsWith('/api/link')) return new Response(JSON.stringify({ url: 'https://maps.google.com/?q=Arena+Cachoeira,+R.+10,+123+-+Setor+Sul,+Goi%C3%A2nia+-+GO&ftid=0x1:0x2' }), { status: 200 });
      if (String(url).includes('/api/?')) return new Response(JSON.stringify({ features: [{ geometry: { coordinates: [-49.25, -16.70] }, properties: { osm_type: 'W', osm_id: 9, name: 'Rua 10', city: 'Goiânia', state: 'Goiás', countrycode: 'BR', osm_key: 'highway' } }] }), { status: 200 });
      throw new Error('inesperado ' + url);
    }));
    const r = await searchPlaces('https://maps.app.goo.gl/XyZ');
    const photonQ = new URL(calls.find((c) => c.includes('/api/?'))).searchParams.get('q');
    expect(photonQ.startsWith('R. 10')).toBe(true); // sem o nome do lugar
    expect(r[0].title).toBe('Arena Cachoeira');
    expect(near(r[0].coord, -49.25, -16.70)).toBe(true);
  });

  it('lugar com todas as palavras no nome vem antes das cidades parecidas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('/api/?')) return new Response(JSON.stringify({ features: [
        { geometry: { coordinates: [-38.95, -12.6] }, properties: { osm_type: 'R', osm_id: 1, name: 'Cachoeira', state: 'Bahia', countrycode: 'BR', osm_key: 'place', osm_value: 'town' } },
        { geometry: { coordinates: [-49.26, -16.68] }, properties: { osm_type: 'N', osm_id: 2, name: 'Arena Cachoeira', city: 'Goiânia', state: 'Goiás', countrycode: 'BR', osm_key: 'leisure', osm_value: 'sports_centre' } },
      ] }), { status: 200 });
      return new Response('{}', { status: 404 });
    }));
    const r = await searchPlaces('arena cachoeira', { near: [-49.2, -16.7] });
    expect(r[0].title).toBe('Arena Cachoeira');
  });
});

describe('texto colado grudado', () => {
  it('acha o link mesmo grudado no nome (campo de uma linha apaga a quebra)', () => {
    expect(extractUrls('Arena Cachoeirahttps://maps.app.goo.gl/AbCd')).toEqual(['https://maps.app.goo.gl/AbCd']);
  });
});
