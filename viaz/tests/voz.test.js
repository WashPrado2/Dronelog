import { describe, it, expect, beforeEach, vi } from 'vitest';

// imita o speechSynthesis do navegador
function fakeSynth() {
  const synth = {
    spoken: [], queue: [], current: null, paused: false,
    get speaking() { return !!this.current; },
    get pending() { return this.queue.length > 0; },
    getVoices: () => [],
    speak(u) { this.spoken.push(u.text); if (this.current) this.queue.push(u); else this.start(u); },
    start(u) { this.current = u; u.onstart?.(); },
    finish() { const u = this.current; this.current = null; u?.onend?.(); const n = this.queue.shift(); if (n) this.start(n); },
    cancel() { const u = this.current; this.queue = []; this.current = null; u?.onerror?.(); },
    resume() { this.paused = false; },
  };
  return synth;
}

describe('voz', () => {
  let synth, voice;
  beforeEach(async () => {
    vi.resetModules();
    synth = fakeSynth();
    globalThis.speechSynthesis = synth;
    globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    voice = await import('../src/services/voice.js');
  });

  it('modo "só alertas" não fala as curvas', () => {
    voice.setVoiceMode('alertas');
    voice.speak('Em 300 metros, vire à direita', { kind: 'instr' });
    voice.speak('Radar a 600 metros', { kind: 'alert' });
    expect(synth.spoken).toEqual(['Radar a 600 metros']);
  });

  it('mudo para na hora o que está falando e não fala mais nada', () => {
    voice.setVoiceMode('tudo');
    voice.speak('Siga pela BR-163 por 40 quilômetros', { kind: 'instr' });
    expect(synth.speaking).toBe(true);
    voice.setVoiceMode('mudo');
    expect(synth.speaking).toBe(false);
    voice.speak('Radar a 600 metros', { kind: 'alert' });
    expect(synth.spoken).toHaveLength(1);
  });

  it('não acumula fila: guarda só a fala mais nova', () => {
    voice.setVoiceMode('tudo');
    voice.speak('um', { kind: 'instr' });
    voice.speak('dois', { kind: 'instr' });
    voice.speak('três', { kind: 'instr' });
    voice.speak('quatro', { kind: 'instr' });
    synth.finish();
    synth.finish();
    expect(synth.spoken).toEqual(['um', 'quatro']);
  });

  it('alerta interrompe a instrução', () => {
    voice.setVoiceMode('tudo');
    voice.speak('Siga pela BR-163 por 40 quilômetros', { kind: 'instr' });
    voice.speak('Radar a 600 metros', { kind: 'alert' });
    expect(synth.current.text).toBe('Radar a 600 metros');
  });
});
