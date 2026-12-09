import { useEffect, useState } from 'react';

const PREFIX = 'rc1_';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}

/** useState que persiste no aparelho (localStorage). */
export function usePersist(key, init) {
  const [val, setVal] = useState(() => {
    const v = load(key, undefined);
    if (v === undefined) return typeof init === 'function' ? init() : init;
    // mescla objetos para que novos campos de configuração recebam valores padrão
    if (init && typeof init === 'object' && !Array.isArray(init) && v && typeof v === 'object' && !Array.isArray(v)) {
      return { ...init, ...v };
    }
    return v;
  });
  useEffect(() => save(key, val), [key, val]);
  return [val, setVal];
}
