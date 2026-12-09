import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapView from './components/MapView.jsx';
import PlaceInput from './components/PlaceInput.jsx';
import RouteCards from './components/RouteCards.jsx';
import NavHUD from './components/NavHUD.jsx';
import ReportSheet from './components/ReportSheet.jsx';
import PoiSheet from './components/PoiSheet.jsx';
import Settings from './components/Settings.jsx';
import LayerSheet from './components/LayerSheet.jsx';
import HomePanel from './components/HomePanel.jsx';
import { LogoMark } from './components/Brand.jsx';
import { UiIcon } from './components/UiIcons.jsx';
import Resumo from './components/tabs/Resumo.jsx';
import Combustivel from './components/tabs/Combustivel.jsx';
import Postos from './components/tabs/Postos.jsx';
import Horarios from './components/tabs/Horarios.jsx';
import Alertas from './components/tabs/Alertas.jsx';
import Trajeto from './components/tabs/Trajeto.jsx';
import { usePersist } from './lib/storage.js';
import { bboxOf, haversine } from './lib/geo.js';
import { fmtDuration, fmtDist, titleCase } from './lib/format.js';
import { useGeolocation, useWakeLock } from './hooks/useGeolocation.js';
import { useBaseData, useRouteInsights } from './hooks/useRouteInsights.js';
import { calculateRoutes, reroute } from './services/routing.js';
import { reverseGeocode } from './services/geocoding.js';
import { FUEL_TYPES, vehicleFromPreset, estimateTripFuel, adjustedDuration, planRefuels, consumption } from './services/fuel.js';
import { referencePrice, isExactPrice } from './services/anp.js';
import { SpeedLimitProvider } from './services/overpass.js';
import { NavigationEngine, RouteSimulator, buildAlertItems } from './services/navigation.js';
import { addReport, confirmReport, removeReport, sharingEnabled, REPORT_TYPES } from './services/reports.js';
import { speak, beep, vibrate, unlockAudio, setVoiceEnabled } from './services/voice.js';
import { buildMapData } from './mapData.js';
import { getConfig } from './config.js';

const DEFAULT_SETTINGS = {
  theme: 'dia', homeCollapsed: false, mapStyle: 'mapa', voice: true, tolerance: 7, alertCameras: true, alertBumps: true, alertReports: true,
  alertRoad: true, alertTolls: true, avoidTolls: false, showTraffic: false, nightAuto: true,
  tomtomKey: '', supabaseUrl: '', supabaseKey: '', show: {},
};

const TABS = [
  ['resumo', 'Resumo'], ['combustivel', 'Combustível'], ['postos', 'Postos'],
  ['horarios', 'Horários'], ['alertas', 'Alertas'], ['trajeto', 'Trajeto'],
];

/** Preço usado no cálculo do custo: manual > média ANP das cidades do caminho > origem > referência. */
function tripPriceFor(fuel, ins, anp, manual) {
  if (manual?.[fuel]) return { price: manual[fuel], source: 'manual', label: 'preço informado por você' };
  const cities = (ins?.anpCities || []).filter((c) => c.p?.[fuel]);
  if (cities.length >= 2) {
    const avg = cities.reduce((a, c) => a + c.p[fuel].med, 0) / cities.length;
    return { price: avg, source: 'anp-rota', label: `média de ${cities.length} cidades do caminho (ANP)` };
  }
  const ref = anp && referencePrice(anp, fuel, { ibge: ins?.originCity?.ibge, uf: ins?.originCity?.uf });
  if (ref) return { ...ref, label: ref.label + ' (ANP)' };
  return { price: FUEL_TYPES[fuel].ref, source: 'padrao', label: 'valor de referência — toque em “Usar meu preço” para ajustar' };
}

export default function App() {
  const [settings, setSettings] = usePersist('settings', DEFAULT_SETTINGS);
  const [vehicle, setVehicle] = usePersist('vehicle', () => vehicleFromPreset('popular'));
  const [manualPrices, setManualPrices] = usePersist('manualPrices', {});
  const [recents, setRecents] = usePersist('recents', []);
  const geo = useGeolocation(true);
  const { db, anp, anpMissing } = useBaseData();

  const [origin, setOrigin] = useState(null); // null = minha localização
  const [dest, setDest] = useState(null);
  const [stops, setStops] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selId, setSelId] = useState(null);
  const [mode, setMode] = useState('explore'); // explore | routes | nav
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('resumo');
  const [sheet, setSheet] = useState('mid'); // min | mid | max
  const [modal, setModal] = useState(null); // settings | layers | report | {poi} | {point}
  const [toast, setToast] = useState(null);
  const [departAt, setDepartAt] = useState(null);
  const [reportsVersion, setReportsVersion] = useState(0);
  const [nav, setNav] = useState(null);
  const [navPos, setNavPos] = useState(null);
  const [follow, setFollow] = useState(true);
  const [northUp, setNorthUp] = useState(false);
  const [sim, setSim] = useState(null);
  const [rerouting, setRerouting] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);

  const mapRef = useRef(null);
  const engineRef = useRef(null);
  const simRef = useRef(null);
  const abortRef = useRef(null);
  const lastReroute = useRef(0);
  const followRef = useRef(true);
  followRef.current = follow;
  const northRef = useRef(false);
  northRef.current = northUp;

  const ins = useRouteInsights(routes, selId, { db, anp, reportsVersion });
  const sel = routes.find((r) => r.id === selId) || null;
  const selIns = sel ? ins.get(sel.id) : {};

  useEffect(() => setVoiceEnabled(settings.voice), [settings.voice]);
  useEffect(() => { if (engineRef.current) engineRef.current.settings = { ...engineRef.current.settings, ...settings }; }, [settings]);

  // cores do app (Ajustes → Cores do app)
  useEffect(() => {
    const t = settings.theme || 'dia';
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'noite' ? '#16181d' : '#ffffff');
  }, [settings.theme]);
  useWakeLock(mode === 'nav');

  const showToast = useCallback((msg, ms = 2800) => {
    setToast(msg);
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => setToast(null), ms);
  }, []);

  const myCoord = geo.pos?.coord || null;
  const originCoord = origin?.coord || myCoord;

  // ------------------------------------------------------------------ cálculo das rotas
  const calc = useCallback(async (o = originCoord, d = dest, st = stops) => {
    if (!d) return;
    if (!o) {
      setError('Escolha o ponto de partida ou permita o acesso à sua localização.');
      setPlannerOpen(true);
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setError('');
    setBusy('Calculando rotas…');
    try {
      const rs = await calculateRoutes({
        origin: o, destination: d.coord, waypoints: st.map((s) => s.coord), avoidTolls: settings.avoidTolls, departAt, signal: ctrl.signal,
      }, (m) => setBusy(m));
      setRoutes(rs);
      setSelId(rs[0].id);
      setMode('routes');
      setTab('resumo');
      setSheet('mid');
      const all = rs.flatMap((r) => [r.coords[0], r.coords[r.coords.length - 1], ...r.coords.filter((_, i) => i % 50 === 0)]);
      setTimeout(() => mapRef.current?.fitBounds(bboxOf(all)), 50);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.message || 'Não foi possível calcular a rota.');
    } finally {
      if (!ctrl.signal.aborted) setBusy('');
    }
  }, [originCoord, dest, stops, settings.avoidTolls, departAt]);

  const chooseDest = (place) => {
    setDest(place);
    setRecents((r) => [place, ...r.filter((x) => x.title !== place.title)].slice(0, 12));
    if (!originCoord) { geo.start(); setPlannerOpen(true); }
    calc(originCoord, place, stops);
  };

  // recalcula quando o usuário muda origem/paradas/pedágio no planejador
  const replan = (o, st) => { if (dest) calc(o ?? originCoord, dest, st ?? stops); };

  // marcar/desmarcar "Sem pedágio" recalcula as rotas
  const tollsRef = useRef(settings.avoidTolls);
  useEffect(() => {
    if (tollsRef.current === settings.avoidTolls) return;
    tollsRef.current = settings.avoidTolls;
    if (dest && mode === 'routes') calc(originCoord, dest, stops);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.avoidTolls]);

  // ------------------------------------------------------------------ resumo por rota (custo, tempo)
  const fuel = vehicle.fuel;
  const summaries = useMemo(() => {
    const out = {};
    for (const r of routes) {
      const i = ins.get(r.id);
      const tp = tripPriceFor(fuel, i, anp, manualPrices);
      const trip = estimateTripFuel(r, vehicle, tp.price, fuel);
      out[r.id] = {
        duration: adjustedDuration(r, vehicle), cost: trip.cost, liters: trip.liters, tripPrice: tp, trip,
        cameras: i.features ? i.features.cameras.length : undefined,
        tolls: i.features ? i.features.tolls.length : undefined,
        badKm: i.features ? i.features.roadSegs.filter((s) => s.kind !== 'obra').reduce((a, s) => a + s.length, 0) / 1000 : 0,
      };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, vehicle, fuel, anp, manualPrices, ins.version]);

  // plano de abastecimento da rota selecionada
  const plan = useMemo(() => {
    // sem os postos do mapa (servidor fora do ar) o plano usa só os postos da pesquisa da ANP nas cidades do caminho
    if (!sel || (!selIns.features && selIns.status !== 'error')) return null;
    const cons = consumption(vehicle, fuel);
    const s = summaries[sel.id];
    const kmPerL = s?.trip?.kmPerL || cons.highway;
    const cands = [];
    for (const st of selIns.stations || []) {
      const price = st.prices?.[fuel];
      if (!price || st.offset > 3000) continue;
      const exact = isExactPrice(st.priceSource?.[fuel]);
      cands.push({
        id: st.id, along: st.along, coord: st.coord, price: exact ? price : price * 1.005, shownPrice: price, source: st.priceSource[fuel],
        label: `${st.name}${st.cityName ? ` — ${st.cityName}-${st.uf}` : ''}`, sub: [st.brand !== st.name ? st.brand : '', `lado ${st.side}`, st.open24 ? '24h' : ''].filter(Boolean).join(' · '),
      });
    }
    for (const c of selIns.anpCities || []) {
      const m = c.m?.[fuel];
      if (!m || c.dist > 8000) continue;
      cands.push({
        id: 'anp-' + c.ibge, along: c.along, coord: c.coord, price: m.p, shownPrice: m.p, source: 'anp-posto',
        label: `${titleCase(m.f)} — ${titleCase(c.nome)}-${c.uf}`, sub: m.e ? titleCase(m.e) : 'endereço na pesquisa da ANP',
      });
    }
    const p = planRefuels({ total: sel.geomDistance, stations: cands, kmPerL, tank: vehicle.tank, startLiters: vehicle.level * vehicle.tank, reserveLiters: vehicle.tank * (vehicle.reservePct ?? 10) / 100 });
    for (const st of p.stops) { st.station = { ...st.station, price: st.station.shownPrice }; st.cost = st.liters * st.station.price; }
    p.cost = p.stops.reduce((a, x) => a + x.cost, 0);
    return p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, selIns.features, selIns.status, selIns.stations, selIns.anpCities, vehicle, fuel, summaries]);

  // ------------------------------------------------------------------ navegação
  const navTitle = dest?.title || 'destino';

  const handleNavEvent = useCallback((ev) => {
    if (ev.type === 'voice') speak(ev.text);
    else if (ev.type === 'alert') {
      beep(ev.item.kind === 'camera' ? 'radar' : 'alerta');
      vibrate(ev.item.kind === 'camera' ? [150, 80, 150] : [120]);
      setTimeout(() => speak(ev.text), 450);
    } else if (ev.type === 'overspeed') {
      beep('excesso');
      if (ev.camera) vibrate([80, 60, 80]);
    } else if (ev.type === 'arrived') {
      speak('Você chegou ao seu destino.');
      simRef.current?.stop();
    } else if (ev.type === 'offroute') {
      doReroute(ev.pos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPosition = useCallback((pos) => {
    const eng = engineRef.current;
    if (!eng) return;
    const st = eng.update(pos);
    setNav(st);
    setNavPos({ coord: st.snapped || pos.coord, heading: pos.heading, nav: true });
    if (followRef.current) mapRef.current?.follow(st.snapped || pos.coord, pos.heading, st.speedKmh, { northUp: northRef.current });
  }, []);

  const doRerouteRef = useRef(null);
  const doReroute = (pos) => doRerouteRef.current?.(pos);
  doRerouteRef.current = async (pos) => {
    const eng = engineRef.current;
    if (!eng || simRef.current || rerouting || Date.now() - lastReroute.current < 15000) return;
    lastReroute.current = Date.now();
    setRerouting(true);
    speak('Recalculando rota.');
    try {
      const r = await reroute(pos.coord, eng.route, { avoidTolls: settings.avoidTolls });
      r.color = '#1a73e8';
      r.label = 'Rota atual';
      eng.setRoute(r, []);
      eng.speedLimits = new SpeedLimitProvider(r);
      setRoutes([r]);
      setSelId(r.id);
    } catch {
      showToast('Sem conexão para recalcular. Siga para a rota original.');
    } finally {
      setRerouting(false);
    }
  };

  // atualiza os alertas da navegação quando os dados da rota chegam
  useEffect(() => {
    const eng = engineRef.current;
    if (mode !== 'nav' || !eng || !sel || eng.route.id !== sel.id) return;
    eng.setItems(buildAlertItems(selIns.features, selIns.reports || []));
  }, [mode, sel, selIns.features, selIns.reports]);

  const startNav = (simulate) => {
    if (!sel) return;
    unlockAudio();
    const items = buildAlertItems(selIns.features, selIns.reports || []);
    engineRef.current = new NavigationEngine(sel, {
      items,
      speedLimits: new SpeedLimitProvider(sel),
      settings,
      durationFactor: summaries[sel.id] ? summaries[sel.id].duration / sel.duration : 1,
      onEvent: handleNavEvent,
    });
    setMode('nav');
    setFollow(true);
    setModal(null);
    setNav(null);
    speak(`Iniciando rota para ${navTitle}. ${fmtDuration(summaries[sel.id]?.duration || sel.duration).replace('h', 'horas').replace('min', 'minutos')}.`);
    if (simulate) {
      const s = new RouteSimulator(sel, { multiplier: 4 });
      simRef.current = s;
      setSim({ multiplier: 4 });
      s.start(onPosition);
    } else {
      geo.start();
    }
  };

  // GPS real alimenta o motor
  useEffect(() => {
    if (mode === 'nav' && !simRef.current && geo.pos) onPosition(geo.pos);
  }, [geo.pos, mode, onPosition]);

  const endNav = () => {
    simRef.current?.stop();
    simRef.current = null;
    setSim(null);
    engineRef.current = null;
    setNav(null);
    setNavPos(null);
    setMode(routes.length ? 'routes' : 'explore');
    setSheet('mid');
    mapRef.current?.resetView();
    if (sel) setTimeout(() => mapRef.current?.fitBounds(bboxOf(sel.coords)), 300);
  };

  const setSimSpeed = (m) => {
    if (!simRef.current) return;
    simRef.current.multiplier = m;
    setSim({ multiplier: m });
  };

  // próximo posto barato à frente (até 150 km) durante a navegação
  const nextStation = useMemo(() => {
    if (mode !== 'nav' || !nav || !selIns.stations) return null;
    let best = null;
    for (const s of selIns.stations) {
      const d = s.along - nav.along;
      if (d < 200 || d > 150000 || s.offset > 2000) continue;
      const p = s.prices?.[fuel];
      if (!p) continue;
      if (!best || p < best.price - 0.005) best = { name: s.name, price: p, dist: d };
    }
    return best;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, nav && Math.round(nav.along / 2000), selIns.stations, fuel]);

  // ------------------------------------------------------------------ alertas da comunidade
  const report = async (type) => {
    let coord, heading = null;
    if (mode === 'nav' && navPos) { coord = navPos.coord; heading = navPos.heading; }
    else if (modal?.point) coord = modal.point;
    else coord = myCoord || mapRef.current?.center();
    if (!coord) return;
    setModal(null);
    await addReport({ type, coord, heading });
    setReportsVersion((v) => v + 1);
    beep('ok');
    showToast(`${REPORT_TYPES[type].icon} ${REPORT_TYPES[type].label} informado. Obrigado!`);
  };

  const sendPrice = async (station, f, price) => {
    await addReport({ type: 'preco', coord: station.coord, price, fuel: f, stationId: station.id });
    setReportsVersion((v) => v + 1);
    showToast('Preço enviado. Obrigado!');
  };

  // ------------------------------------------------------------------ cliques no mapa
  const findPoi = (id, kind) => {
    const f = selIns.features;
    if (kind === 'station') return (selIns.stations || f?.stations || []).find((s) => s.id === id);
    if (kind === 'camera') return f?.cameras.find((s) => s.id === id);
    if (kind === 'toll') return f?.tolls.find((s) => s.id === id);
    if (kind === 'bump') return f?.bumps.find((s) => s.id === id);
    if (kind === 'hazard') return f?.hazards.find((s) => s.id === id);
    if (kind === 'road') return f?.roadSegs.find((s) => s.id === id);
    if (kind === 'report') return (selIns.reports || []).find((s) => s.id === id);
    return null;
  };
  const onPoi = (id, kind) => {
    const item = findPoi(id, kind);
    if (item) setModal({ poi: item, kind });
  };
  const onLongPress = async (coord) => {
    if (mode === 'nav') return;
    setModal({ point: coord, place: null });
    const place = await reverseGeocode(coord);
    setModal((m) => (m?.point === coord ? { ...m, place } : m));
  };

  const focus = (coord, zoom = 14) => {
    if (window.innerWidth < 800) setSheet('min');
    mapRef.current?.flyTo(coord, zoom);
  };

  // ------------------------------------------------------------------ mapa
  const show = { stations: true, cameras: true, tolls: true, bumps: true, hazards: true, roads: true, reports: true, ...(settings.show || {}) };
  const mapData = useMemo(() => buildMapData({
    routes, selectedId: selId, navigating: mode === 'nav', insights: ins, fuel, show,
    origin: mode === 'nav' ? null : routes.length ? routes[0].coords[0] : origin?.coord,
    destination: dest?.coord, stops: mode === 'nav' ? [] : stops, plan,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [routes, selId, mode, ins.version, fuel, JSON.stringify(show), origin, dest, stops, plan]);

  const userMarker = mode === 'nav' ? navPos : geo.pos ? { coord: geo.pos.coord, heading: geo.pos.heading || 0 } : null;
  const night = new Date().getHours() >= 18 || new Date().getHours() < 6;
  const styleKey = mode === 'nav' && settings.nightAuto && night && settings.mapStyle === 'mapa' ? 'noturno' : settings.mapStyle;
  const cfg = getConfig();

  const locate = () => {
    geo.start();
    if (myCoord) mapRef.current?.flyTo(myCoord, 15);
    else showToast('Procurando sua localização…');
  };
  const centeredOnce = useRef(false);
  useEffect(() => {
    // primeira localização: centraliza o mapa
    if (geo.pos && mode === 'explore' && !centeredOnce.current && !dest) { centeredOnce.current = true; mapRef.current?.flyTo(geo.pos.coord, 13); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.pos]);

  const clearAll = () => {
    abortRef.current?.abort();
    setRoutes([]); setSelId(null); setDest(null); setStops([]); setMode('explore'); setError(''); setBusy(''); setPlannerOpen(false); setDepartAt(null);
  };

  const tabCtx = sel ? {
    route: sel, ins: selIns, vehicle, setVehicle, trip: summaries[sel.id]?.trip, tripPrice: summaries[sel.id]?.tripPrice,
    duration: summaries[sel.id]?.duration ?? sel.duration, durationFactor: summaries[sel.id] ? summaries[sel.id].duration / sel.duration : 1,
    plan, anp, anpMissing, setTab, departAt, setDepartAt,
    setManualPrice: (f, v) => setManualPrices((m) => ({ ...m, [f]: v })),
    onFocus: focus, onPoi, onRetry: () => ins.retry(sel.id),
  } : null;

  const TabComp = { resumo: Resumo, combustivel: Combustivel, postos: Postos, horarios: Horarios, alertas: Alertas, trajeto: Trajeto }[tab];
  const myLocOption = myCoord ? [{ id: 'me', title: 'Sua localização', subtitle: 'GPS', coord: myCoord, icon: '🎯', me: true }] : [];

  return (
    <div className={`app mode-${mode}`}>
      <MapView
        ref={mapRef}
        styleKey={styleKey}
        data={mapData}
        user={userMarker}
        onPoiClick={onPoi}
        onRouteClick={(id) => { if (mode === 'routes') setSelId(id); }}
        onLongPress={onLongPress}
        onUserMove={() => { if (mode === 'nav') setFollow(false); }}
        trafficKey={cfg.tomtomKey}
        showTraffic={settings.showTraffic}
      />

      {mode !== 'nav' && (
        <div className="top">
          {mode === 'explore' && !plannerOpen ? (
            <div className="search-card">
              <PlaceInput placeholder="Para onde vamos?" icon={<LogoMark size={30} />} value={dest} near={myCoord} recents={recents} onSelect={chooseDest} />
              <button className="icon-btn" onClick={() => setModal('settings')} title="Ajustes"><UiIcon name="gear" /></button>
            </div>
          ) : (
            <div className="planner">
              <div className="pl-head">
                <button className="pl-back" onClick={clearAll} aria-label="Voltar"><UiIcon name="back" size={22} /></button>
                <b>Sua viagem</b>
                <button className="pl-swap" title="Inverter origem e destino" onClick={() => { if (!dest) return; const o = origin || (myCoord ? { title: 'Sua localização', coord: myCoord } : null); if (!o) return; setOrigin(dest); setDest(o); calc(dest.coord, o, [...stops].reverse()); }}><UiIcon name="swap" size={20} /></button>
              </div>
              <div className="pl-box">
                <div className="pl-row">
                  <PlaceInput placeholder="De onde você sai?" icon={<i className="pl-dot from" />} value={origin || (myCoord ? { title: 'Sua localização' } : null)} near={myCoord}
                    recents={recents} extraOptions={myLocOption}
                    onSelect={(p) => { const o = p.me ? null : p; setOrigin(o); replan(p.coord); }}
                    onClear={() => setOrigin(null)} />
                </div>
                {stops.map((s, i) => (
                  <div className="pl-row" key={i}>
                    <PlaceInput placeholder={`Parada ${i + 1}`} icon={<i className="pl-dot stop">{i + 1}</i>} value={s} near={myCoord} onSelect={(p) => { const st = stops.map((x, j) => (j === i ? p : x)); setStops(st); replan(null, st); }} />
                    <button className="pl-del" aria-label={`Tirar parada ${i + 1}`} onClick={() => { const st = stops.filter((_, j) => j !== i); setStops(st); replan(null, st); }}><UiIcon name="close" size={18} /></button>
                  </div>
                ))}
                <div className="pl-row">
                  <PlaceInput placeholder="Para onde vamos?" icon={<i className="pl-dot to" />} value={dest} near={myCoord} recents={recents} onSelect={chooseDest} autoFocus={!dest} />
                </div>
              </div>
              <div className="pl-opts">
                {stops.length < 3 && dest ? <button className="opt" onClick={() => setModal({ addStop: true })}><UiIcon name="plus" size={16} /> Parada</button> : null}
                <button className={'opt' + (settings.avoidTolls ? ' on' : '')} aria-pressed={settings.avoidTolls} onClick={() => setSettings({ ...settings, avoidTolls: !settings.avoidTolls })}>
                  <UiIcon name={settings.avoidTolls ? 'check' : 'toll'} size={16} /> Sem pedágio
                </button>
                <button className="opt" onClick={() => setModal('settings')}><UiIcon name="car" size={16} /> {FUEL_TYPES[vehicle.fuel].short}</button>
              </div>
            </div>
          )}
          {busy ? <div className="busy"><span className="spinner small" /> {busy}</div> : null}
          {error ? <div className="note error">{error}</div> : null}
          {geo.error && !origin ? <div className="note warn">{geo.error}</div> : null}
        </div>
      )}

      {mode !== 'nav' && (() => {
        const fabs = (
          <div className={'fabs' + (mode === 'routes' ? ' with-sheet ' + sheet : ' inline')}>
            <button className="fab" onClick={() => setModal('layers')} title="Tipo de mapa e camadas"><UiIcon name="layers" /></button>
            <button className="fab locate" onClick={locate} title="Minha localização"><UiIcon name="locate" /></button>
            <button className="fab report" onClick={() => setModal('report')} title="Informar alerta"><UiIcon name="alert" /></button>
          </div>
        );
        if (mode !== 'explore') return fabs;
        return (
          <div className="explore-bottom">
            {fabs}
            <HomePanel db={db} anp={anp} coord={myCoord} fuel={fuel} recents={recents} onPick={chooseDest}
              collapsed={!!settings.homeCollapsed} onToggle={() => setSettings({ ...settings, homeCollapsed: !settings.homeCollapsed })} />
          </div>
        );
      })()}

      {mode === 'routes' && sel && tabCtx && (
        <div className={'sheet ' + sheet}>
          <button className="grip" onClick={() => setSheet(sheet === 'max' ? 'min' : sheet === 'mid' ? 'max' : 'mid')} aria-label="Expandir"><i /></button>
          <RouteCards routes={routes} selectedId={selId} onSelect={(id) => { setSelId(id); if (sheet === 'min') setSheet('mid'); }} summaries={summaries} />
          <div className="tabs">
            {TABS.map(([k, label]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); if (sheet === 'min') setSheet('mid'); }}>{label}</button>)}
          </div>
          <div className="sheet-body">{TabComp ? <TabComp ctx={tabCtx} /> : null}</div>
          <div className="sheet-actions">
            <button className="btn ghost" onClick={() => startNav(true)}>▶ Simular</button>
            <button className="btn primary" onClick={() => startNav(false)}>Iniciar navegação</button>
          </div>
        </div>
      )}

      {mode === 'nav' && (
        <NavHUD
          nav={nav} destTitle={navTitle} onEnd={endNav} onReport={() => setModal('report')}
          voice={settings.voice} onToggleVoice={() => setSettings({ ...settings, voice: !settings.voice })}
          follow={follow} onRecenter={() => setFollow(true)}
          onOverview={() => { setFollow(false); mapRef.current?.resetView(); if (sel) mapRef.current?.fitBounds(bboxOf(sel.coords), 60); }}
          sim={sim} onSimSpeed={setSimSpeed} rerouting={rerouting} nextStation={nextStation} fuelLabel={FUEL_TYPES[fuel].short.toLowerCase()}
          northUp={northUp} onToggleNorth={() => setNorthUp((n) => !n)}
        />
      )}

      {modal === 'settings' && <Settings settings={settings} setSettings={setSettings} vehicle={vehicle} setVehicle={setVehicle} onClose={() => setModal(null)} anp={anp} />}
      {modal === 'layers' && <LayerSheet settings={settings} setSettings={setSettings} onClose={() => setModal(null)} hasTraffic={!!cfg.tomtomKey} />}
      {(modal === 'report' || modal?.report) && (
        <ReportSheet onPick={report} onClose={() => setModal(null)} shared={sharingEnabled()}
          where={mode === 'nav' ? 'Será marcado na sua posição atual, no seu sentido' : modal?.point ? 'No ponto escolhido no mapa' : 'Na sua localização (ou no centro do mapa)'} />
      )}
      {modal?.addStop && (
        <div className="sheet-modal" onClick={() => setModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h3>Adicionar parada</h3><button className="x" onClick={() => setModal(null)}>✕</button></div>
            <PlaceInput placeholder="Cidade, endereço ou lugar" icon="🟠" near={myCoord} autoFocus onSelect={(p) => { const st = [...stops, p]; setStops(st); setModal(null); replan(null, st); }} />
          </div>
        </div>
      )}
      {modal?.poi && (
        <PoiSheet item={modal.poi} kind={modal.kind} onClose={() => setModal(null)}
          onNavigate={(it) => { setModal(null); chooseDest({ id: it.id, title: it.name, coord: it.coord }); }}
          onAddStop={(it) => { const st = [...stops, { id: it.id, title: it.name, coord: it.coord }]; setStops(st); setModal(null); setPlannerOpen(true); replan(null, st); }}
          onPrice={sendPrice}
          onConfirm={(r) => { confirmReport(r); setReportsVersion((v) => v + 1); setModal(null); showToast('Obrigado pela confirmação!'); }}
          onDeny={(r) => { removeReport(r.id); setReportsVersion((v) => v + 1); setModal(null); showToast('Alerta removido.'); }}
        />
      )}
      {modal?.point && !modal.report && (
        <div className="sheet-modal" onClick={() => setModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h3>{modal.place?.title || 'Ponto no mapa'}</h3><button className="x" onClick={() => setModal(null)}>✕</button></div>
            <p className="muted small">{modal.place?.subtitle || `${modal.point[1].toFixed(5)}, ${modal.point[0].toFixed(5)}`}{myCoord ? ` · ${fmtDist(haversine(myCoord, modal.point))} de você` : ''}</p>
            <div className="col gap">
              <button className="btn primary" onClick={() => { const p = modal.place || { id: 'pt', title: 'Ponto no mapa', coord: modal.point }; setModal(null); chooseDest({ ...p, coord: modal.point }); }}>Ir para cá</button>
              <button className="btn" onClick={() => { const p = { ...(modal.place || { title: 'Ponto no mapa' }), coord: modal.point }; setOrigin(p); setModal(null); setPlannerOpen(true); replan(p.coord); }}>Sair daqui</button>
              {dest ? <button className="btn" onClick={() => { const st = [...stops, { ...(modal.place || { title: 'Parada' }), coord: modal.point }]; setStops(st); setModal(null); setPlannerOpen(true); replan(null, st); }}>Adicionar como parada</button> : null}
              <button className="btn ghost" onClick={() => setModal({ ...modal, report: true })}>⚠️ Informar alerta aqui</button>
            </div>
          </div>
        </div>
      )}
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
