// Voz no iPhone: o Safari só fala depois de um toque, fica mudo no modo silencioso
// e às vezes perde a fala dita logo depois de cancelar outra.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { frozenLinkTarget } from '../src/services/update.js';

function fakeSynth({ blockAll = false } = {}) {
  return {
    spoken: [], queue: [], current: null, paused: false,
    get speaking() { return !!this.current; },
    get pending() { return this.queue.length > 0; },
    getVoices: () => [{ name: 'Luciana', lang: 'pt-BR' }, { name: 'Luciana (Melhorada)', lang: 'pt-BR' }],
    speak(u) { this.spoken.push(u); if (blockAll) return; if (this.current) this.queue.push(u); else this.start(u); },
    start(u) { this.current = u; u.onstart?.(); },
    finish() { const u = this.current; this.current = null; u?.onend?.(); const n = this.queue.shift(); if (n) this.start(n); },
    cancel() { const u = this.current; this.queue = []; this.current = null; u?.onerror?.({ error: 'interrupted' }); },
    resume() { this.paused = false; },
  };
}

async function loadVoice({ ios = false, blockAll = false } = {}) {
  vi.resetModules();
  const synth = fakeSynth({ blockAll });
  globalThis.speechSynthesis = synth;
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  vi.stubGlobal('navigator', ios
    ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5, audioSession: { type: 'auto' } }
    : { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', platform: 'Win32', maxTouchPoints: 0 });
  const voice = await import('../src/services/voice.js');
  return { synth, voice };
}

describe('voz no iPhone', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('não força uma voz pelo nome (só o idioma pt-BR)', async () => {
    const { synth, voice } = await loadVoice({ ios: true });
    voice.speak('Em 300 metros, vire à direita', { kind: 'instr' });
    const u = synth.spoken.at(-1);
    expect(u.lang).toBe('pt-BR');
    expect(u.voice).toBeUndefined();
  });

  it('no computador continua escolhendo a voz em português', async () => {
    const { synth, voice } = await loadVoice({ ios: false });
    voice.speak('Radar a 600 metros', { kind: 'alert' });
    expect(synth.spoken.at(-1).voice?.name).toBe('Luciana');
  });

  it('o toque de "Iniciar" pede o som de reprodução (toca mesmo no silencioso)', async () => {
    const { voice } = await loadVoice({ ios: true });
    voice.unlockAudio();
    expect(navigator.audioSession.type).toBe('playback');
    voice.releaseAudio();
    expect(navigator.audioSession.type).toBe('auto');
  });

  it('alerta que interrompe espera um instante antes de falar (o iPhone perdia a fala)', async () => {
    const { synth, voice } = await loadVoice({ ios: true });
    voice.speak('Siga pela BR-153 por 40 quilômetros', { kind: 'instr' });
    voice.speak('Radar a 600 metros', { kind: 'alert' });
    expect(synth.current).toBeNull(); // cancelou a curva
    voice.speak('Lombada', { kind: 'info' }); // fala menor espera, não atropela
    vi.advanceTimersByTime(200);
    expect(synth.current.text).toBe('Radar a 600 metros');
  });

  it('navegador bloqueou a voz: avisa para tocar na tela', async () => {
    const { voice } = await loadVoice({ ios: true, blockAll: true });
    const seen = [];
    voice.onVoiceBlocked((b) => seen.push(b));
    voice.speak('Iniciando rota', { kind: 'info' });
    vi.advanceTimersByTime(3000);
    expect(voice.isVoiceBlocked()).toBe(true);
    expect(seen).toEqual([true]);
    voice.unlockAudio();
    expect(voice.isVoiceBlocked()).toBe(false);
  });

  it('"Testar a voz" fala mesmo no modo mudo', async () => {
    const { synth, voice } = await loadVoice({ ios: false });
    voice.setVoiceMode('mudo');
    voice.testVoice();
    expect(synth.current?.text).toMatch(/voz do VIAZ/);
  });
});

describe('link antigo da Vercel', () => {
  const prod = 'https://dronelog-r6sb.vercel.app';
  it('link de uma versão (fica parado): manda para o link oficial', () => {
    expect(frozenLinkTarget({ hostname: 'dronelog-r6sb-yp7m7rx9u-washprado2s-projects.vercel.app' }, prod)).toBe(prod);
  });
  it('já está no link oficial, no computador ou sem saber o oficial: não avisa', () => {
    expect(frozenLinkTarget({ hostname: 'dronelog-r6sb.vercel.app' }, prod)).toBeNull();
    expect(frozenLinkTarget({ hostname: 'localhost' }, prod)).toBeNull();
    expect(frozenLinkTarget({ hostname: 'x-abc.vercel.app' }, '')).toBeNull();
  });
});
