import { useEffect, useRef, useState } from 'react';
import MapView from './MapView.jsx';
import { fetchLiveTrip, liveConfigFromLink } from '../services/share.js';
import { getConfig } from '../config.js';
import { fmtDayClock, fmtAgo } from '../lib/format.js';
import { LogoMark } from './Brand.jsx';

/** Página de quem acompanha a viagem ao vivo (link ?acompanhar=código). */
export default function LiveViewer({ code }) {
  const [trip, setTrip] = useState(null);
  const [err, setErr] = useState('');
  const mapRef = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    const own = getConfig();
    const cfg = liveConfigFromLink(new URLSearchParams(location.search).get('sb')) || (own.supabaseUrl && own.supabaseKey ? own : null);
    if (!cfg) { setErr('Link incompleto. Peça para enviarem o link de novo pelo VIAZ.'); return undefined; }
    let alive = true;
    const tick = () => fetchLiveTrip(code, cfg).then((t) => {
      if (!alive) return;
      if (!t) { setErr('Viagem não encontrada ou já encerrada.'); return; }
      setTrip(t);
      if (t.lat != null && first.current) { first.current = false; setTimeout(() => mapRef.current?.flyTo([t.lon, t.lat], 11), 300); }
    }).catch(() => setErr('Sem conexão. Tentando de novo…'));
    tick();
    const id = setInterval(tick, 30000);
    return () => { alive = false; clearInterval(id); };
  }, [code]);
  const pos = trip?.lat != null ? [trip.lon, trip.lat] : null;
  const data = {
    routes: { type: 'FeatureCollection', features: [] }, segs: { type: 'FeatureCollection', features: [] }, points: { type: 'FeatureCollection', features: [] },
    marks: { type: 'FeatureCollection', features: trip?.dest_lat != null ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [trip.dest_lon, trip.dest_lat] }, properties: { icon: 'pin|B|#d93025', kind: 'destination' } }] : [] },
  };
  return (
    <div className="app mode-live">
      <MapView ref={mapRef} styleKey="mapa" data={data} user={pos ? { coord: pos, heading: 0 } : null} onPoiClick={() => {}} onRouteClick={() => {}} onLongPress={() => {}} onUserMove={() => {}} />
      <div className="top"><div className="search-card live"><LogoMark size={30} /><div><b>Acompanhando viagem</b><small>{trip?.destino ? `para ${trip.destino}` : ''}</small></div></div></div>
      <div className="live-card">
        {err ? <p className="note warn">{err}</p> : null}
        {trip ? (
          <>
            <b>{trip.chegou ? '✓ Chegou ao destino' : trip.chegada ? `Chegada prevista: ${fmtDayClock(trip.chegada)}` : 'Em viagem'}</b>
            <span>{trip.velocidade != null ? `${trip.velocidade} km/h · ` : ''}atualizado {fmtAgo(Date.parse(trip.atualizado_em))}</span>
            {pos ? <button className="btn ghost small" onClick={() => mapRef.current?.flyTo(pos, 13)}>Ver posição</button> : null}
          </>
        ) : !err ? <span>Carregando…</span> : null}
      </div>
    </div>
  );
}
