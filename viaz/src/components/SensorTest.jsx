import { useEffect, useRef, useState } from 'react';
import { PotholeDetector, requestMotionPermission } from '../services/potholes.js';

/** Mostra se o sensor de movimento está funcionando e se o celular está firme no suporte. */
export default function SensorTest({ onClose }) {
  const [st, setSt] = useState({ perm: 'pedindo' });
  const det = useRef(null);
  const peak = useRef(0);
  useEffect(() => {
    let alive = true;
    det.current = new PotholeDetector({});
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const r = e.rotationRate || {};
      det.current.feed({ t: Date.now(), ax: a.x, ay: a.y, az: a.z, rx: r.alpha, ry: r.beta, rz: r.gamma });
      const last = det.current.buf[det.current.buf.length - 1];
      if (last) peak.current = Math.max(peak.current * 0.995, Math.abs(last.v));
    };
    requestMotionPermission().then((p) => {
      if (!alive) return;
      setSt({ perm: p });
      if (p === 'ok') window.addEventListener('devicemotion', onMotion);
    });
    const id = setInterval(() => { if (det.current) setSt((s) => ({ ...s, ...det.current.status(), peak: peak.current })); }, 400);
    return () => { alive = false; clearInterval(id); window.removeEventListener('devicemotion', onMotion); };
  }, []);
  const noData = st.perm === 'ok' && !st.samples;
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>🕳️ Teste do sensor</h3><button className="x" onClick={onClose}>✕</button></div>
        {st.perm === 'negado' ? <p className="note error">Permissão do sensor negada. No iPhone: Ajustes → Safari → Movimento e Orientação.</p> : null}
        {st.perm === 'indisponivel' || noData ? <p className="note warn">Este aparelho/navegador não está enviando dados do acelerômetro.</p> : null}
        {st.samples ? (
          <>
            <div className={'sensor-state ' + (st.mounted ? 'ok' : 'warn')}>{st.mounted ? '✓ Celular firme — detector pronto' : 'Celular se mexendo — prenda no suporte'}</div>
            <p className="muted small">Vibração da pista agora: {st.sigma?.toFixed(2).replace('.', ',')} m/s² · maior pancada recente: {(st.peak / 9.81).toFixed(2).replace('.', ',')} g · leituras: {st.samples}</p>
            <p className="muted small">Um buraco de verdade costuma passar de 0,5 g. Com o carro parado, bata de leve no painel: o valor sobe, mas o detector só conta acima de 20 km/h.</p>
          </>
        ) : null}
      </div>
    </div>
  );
}
