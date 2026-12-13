// Localização do celular (GPS).
import { useCallback, useEffect, useState } from 'react';
import { ler, gravar } from '../lib/store.js';

const CHAVE = 'dl1_gps';

export const ultimaPosicao = () => ler(CHAVE, null);

function mensagem(e) {
  if (!navigator.geolocation) return 'Este aparelho não informa a localização.';
  if (e?.code === 1) return 'A localização está bloqueada para o app. Libere nas configurações do navegador (ícone de cadeado ao lado do endereço) ou do celular.';
  if (e?.code === 3) return 'O GPS demorou para responder. Tente de novo em lugar aberto.';
  return 'Não consegui pegar a localização agora.';
}

/** Pede a posição uma vez. Devolve { ponto: [lon, lat], precisao } */
export function pegarPosicao({ alta = true, timeout = 15000 } = {}) {
  return new Promise((ok, falha) => {
    if (!navigator.geolocation) { falha(new Error(mensagem())); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const r = { ponto: [p.coords.longitude, p.coords.latitude], precisao: p.coords.accuracy, em: Date.now() };
        gravar(CHAVE, r);
        ok(r);
      },
      (e) => falha(new Error(mensagem(e))),
      { enableHighAccuracy: alta, timeout, maximumAge: 60000 },
    );
  });
}

/** Acompanha a posição enquanto `ativo` (ponto azul no mapa, marcar contorno andando). */
export function useGps(ativo) {
  const [pos, setPos] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!ativo || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const r = { ponto: [p.coords.longitude, p.coords.latitude], precisao: p.coords.accuracy, em: Date.now() };
        setPos(r);
        setErro('');
        gravar(CHAVE, r);
      },
      (e) => setErro(mensagem(e)),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [ativo]);
  const pedir = useCallback(() => pegarPosicao().then((r) => { setPos(r); return r; }).catch((e) => { setErro(e.message); throw e; }), []);
  return { pos, erro, pedir };
}
