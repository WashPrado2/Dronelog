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
import Viagem from './components/tabs/Viagem.jsx';
import Seguranca from './components/tabs/Seguranca.jsx';
import SosSheet from './components/SosSheet.jsx';
import TripQuestions from './components/TripQuestions.jsx';
import ReviewSheet from './components/ReviewSheet.jsx';
import SensorTest from './components/SensorTest.jsx';
import { SaveSheet, SavedSheet } from './components/SavedPlaces.jsx';
import { findSaved } from './lib/savedPlaces.js';
import { usePersist } from './lib/storage.js';
import { createNearResolver, rememberRegion } from './lib/searchArea.js';
import { bboxOf, haversine } from './lib/geo.js';
import { fmtDuration, fmtDist, titleCase } from './lib/format.js';
import { useGeolocation, useWakeLock } from './hooks/useGeolocation.js';
import { useBaseData, useRouteInsights } from './hooks/useRouteInsights.js';
import { calculateRoutes, reroute, avoidCheck } from './services/routing.js';
import { reverseGeocode } from './services/geocoding.js';
import { FUEL_TYPES, vehicleFromPreset, estimateTripFuel, adjustedDuration, planRefuels, consumption } from './services/fuel.js';
import { referencePrice, isExactPrice } from './services/anp.js';
import { SpeedLimitProvider, primeFeatureCache } from './services/overpass.js';
import { NavigationEngine, RouteSimulator, buildAlertItems, buildTripAlertItems } from './services/navigation.js';
import { planItinerary, defaultPrefs, mealsInTrip, buildStopCandidates, syntheticFuelStops, timeAtAlong, remainingStopTime, routeClock, STOP_TYPES } from './services/itinerary.js';
import { vehicleKind, tollEstimate, DEFAULT_TOLL_FARE, restrictionConflicts, DriverLog, driverLogVoice } from './services/truck.js';
import { routeWeather, weatherWarnings, weatherHere } from './services/weather.js';
import { tilesForRoute, downloadTiles, vectorTemplate, saveTrip, loadTrip, clearTrip, likelyNoSignal, recordNoSignal, knownNoSignal } from './services/offline.js';
import { PotholeDetector, requestMotionPermission, storeDetection, pendingReview, setDetectionStatus, storeRough, loadRough } from './services/potholes.js';
import { liveEnabled, startLiveTrip, updateLiveTrip } from './services/share.js';
import FeedbackSheet from './components/FeedbackSheet.jsx';
import WelcomeSheet, { LocationHelp } from './components/WelcomeSheet.jsx';
import { onBackButton, openExternal } from './lib/native.js';
import { nearestCity } from './services/municipios.js';
import { addReport, confirmReport, removeReport, sharingEnabled, REPORT_TYPES } from './services/reports.js';
import { speak, beep, vibrate, unlockAudio, releaseAudio, setVoiceMode } from './services/voice.js';
import { setUpdateBusy, frozenLinkTarget } from './services/update.js';
import { buildMapData } from './mapData.js';
import { DARK_STYLES } from './mapStyles.js';
import { getConfig } from './config.js';

const DEFAULT_SETTINGS = {
  theme: 'auto', themeV: 2, homeCollapsed: false, mapStyle: 'mapa', tolerance: 7, alertCameras: true, alertBumps: true, alertReports: true,
  alertRoad: true, alertTolls: true, avoidTolls: false, avoidFerries: false, avoidUnpaved: false, showTraffic: false,
  tomtomKey: '', supabaseUrl: '', supabaseKey: '', show: {},
  alertDanger: true, alertWeather: true, alertPlan: true, alertFatigue: true, potholeAuto: false, sosName: '', sosPhone: '',
};

// 4 abas (antes eram 8): o que importa na viagem fica junto
const TABS = [['viagem', 'Viagem'], ['combustivel', 'Combustível'], ['seguranca', 'Segurança'], ['rota', 'Rota']];
const TAB_ALIAS = { resumo: 'rota', horarios: 'rota', trajeto: 'rota', alertas: 'seguranca', postos: 'combustivel' };
const TAB_PARTS = { viagem: [Viagem], combustivel: [Combustivel, Postos], seguranca: [Seguranca, Alertas], rota: [Resumo, Horarios, Trajeto] };

const PLAN_LABEL = (st, pro) => st.types.includes('sleep') ? `${STOP_TYPES.sleep.icon} ${pro ? 'Descanso diário' : 'Pernoite'}` : st.types.includes('meal') ? `${STOP_TYPES.meal.icon} Refeição` : st.types.includes('fuel') ? `${STOP_TYPES.fuel.icon} Abastecer` : `${STOP_TYPES.rest.icon} Pausa`;

/** Junta trechos sem sinal estimados e os já registrados, sem repetir. */
function mergeNoSignal(a, b) {
  const all = [...a, ...b].sort((x, y) => x.from - y.from);
  const out = [];
  for (const s of all) {
    const last = out[out.length - 1];
    if (last && s.from <= last.to + 1000) { last.to = Math.max(last.to, s.to); last.length = last.to - last.from; if (s.kind === 'registrado') last.kind = 'registrado'; }
    else out.push({ ...s });
  }
  return out;
}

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
  const [saved, setSaved] = usePersist('salvos', []); // Casa, Trabalho e outros (só no aparelho)
  const [copilot, setCopilot] = usePersist('copilot', {});
  const [mode, setMode] = useState('explore'); // explore | routes | nav
  const geo = useGeolocation(true, { background: mode === 'nav' });
  const { db, anp, anpMissing } = useBaseData();

  const [origin, setOrigin] = useState(null); // null = minha localização
  const [dest, setDest] = useState(null);
  const [stops, setStops] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selId, setSelId] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('viagem');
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
  // com as rotas na tela, o planejador vira uma linha (sobra mapa no celular); "Editar" abre tudo de novo
  const [plannerFull, setPlannerFull] = useState(false);
  // marcar um lugar arrastando o mapa (quando a busca não acha): { kind: 'dest' | 'origin' | 'stop', index }
  const [pickMap, setPickMap] = useState(null);
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));
  const [weather, setWeather] = useState({ key: '', status: 'idle', points: [] });
  const [offline, setOffline] = useState({}); // por rota: { status, done, total, bytes, error }
  const [navItin, setNavItin] = useState(null);
  const [etaMode, setEtaMode] = useState('stops');
  const [jornada, setJornada] = useState(null);
  const [detStatus, setDetStatus] = useState(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [liveTrip, setLiveTrip] = useState(null);
  const [savedTrip, setSavedTrip] = useState(null);
  const [review, setReview] = useState(null); // { items, rough }
  // app Android: "voltar" fecha a janela aberta; sem janela, deixa o VIAZ em segundo plano
  const backState = useRef({});
  backState.current = { modal, review, plannerOpen, plannerFull: plannerFull && mode === 'routes', welcome: !settings.welcomeSeen, pickMap };
  useEffect(() => {
    let off = () => {};
    onBackButton(() => {
      const b = backState.current;
      if (b.pickMap) { setPickMap(null); return true; }
      if (b.modal) { setModal(null); return true; }
      if (b.review) { setReview(null); return true; }
      if (b.welcome) { setSettings((st) => ({ ...st, welcomeSeen: true })); return true; }
      if (b.plannerFull) { setPlannerFull(false); return true; }
      return false;
    }).then((f) => { off = f; });
    return () => off();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [wxHere, setWxHere] = useState(null); // tempo agora onde você está

  const mapRef = useRef(null);
  const engineRef = useRef(null);
  const simRef = useRef(null);
  const abortRef = useRef(null);
  const lastReroute = useRef(0);
  const driverLogRef = useRef(null);
  const detectorRef = useRef(null);
  const sensorsOff = useRef(null);
  const navStartRef = useRef(0);
  const navItinRef = useRef(null);
  navItinRef.current = navItin;
  const liveRef = useRef(null);
  liveRef.current = liveTrip;
  const lastTick = useRef({ jornada: 0, live: 0, save: 0 });
  const downloadRef = useRef(null);
  const wxHereRef = useRef(null);
  wxHereRef.current = wxHere;
  const wxSpoken = useRef({ rain: 0, soon: 0 });

  const kind = vehicleKind(vehicle);
  const truck = kind === 'caminhao';
  const prefs = useMemo(() => ({ ...defaultPrefs(kind), tollFare: DEFAULT_TOLL_FARE, ...(copilot[kind] || {}) }), [copilot, kind]);
  const setPrefs = useCallback((p) => setCopilot((c) => ({ ...c, [kind]: p })), [kind, setCopilot]);

  const ins = useRouteInsights(routes, selId, { db, anp, reportsVersion, truck, heavy: truck || kind === 'onibus' });
  const sel = routes.find((r) => r.id === selId) || null;
  const selIns = sel ? ins.get(sel.id) : {};

  // voz: 'tudo', 'alertas' (só avisos) ou 'mudo' (quem tinha desligado a voz antes continua sem voz)
  const voiceMode = settings.voiceMode || (settings.voice === false ? 'mudo' : 'tudo');
  useEffect(() => setVoiceMode(voiceMode), [voiceMode]);
  // não troca de versão no meio da viagem
  useEffect(() => setUpdateBusy(mode === 'nav'), [mode]);
  const frozenTo = useMemo(() => frozenLinkTarget(), []);
  useEffect(() => { if (engineRef.current) engineRef.current.settings = { ...engineRef.current.settings, ...settings }; }, [settings]);

  // versão antiga tinha 3 combinações de cores e mapas claro/noturno separados: agora é Dia, Noite ou automático
  useEffect(() => {
    if (settings.themeV === 2) return;
    setSettings((s) => ({ ...s, theme: s.theme === 'noite' ? 'noite' : 'auto', mapStyle: ['noturno', 'claro'].includes(s.mapStyle) ? 'mapa' : s.mapStyle, themeV: 2 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // cores do app: claro de dia, preto à noite (automático pelo horário, ou fixo em Ajustes)
  const hourNow = new Date(minute * 60000).getHours();
  const theme = settings.theme === 'dia' || settings.theme === 'noite' ? settings.theme : hourNow >= 18 || hourNow < 6 ? 'noite' : 'dia';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'noite' ? '#0b0b0d' : '#ffffff');
  }, [theme]);
  useWakeLock(mode === 'nav');

  // relógio de minuto (para "sair agora" e a chegada prevista)
  useEffect(() => {
    const id = setInterval(() => setMinute(Math.floor(Date.now() / 60000)), 60000);
    return () => clearInterval(id);
  }, []);

  // sinal de internet
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // viagem que ficou salva no aparelho (app fechou, sem sinal…)
  useEffect(() => { loadTrip().then((t) => { if (t?.route?.coords?.length) setSavedTrip(t); }).catch(() => {}); }, []);

  const showToast = useCallback((msg, ms = 2800) => {
    setToast(msg);
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => setToast(null), ms);
  }, []);

  const myCoord = geo.pos?.coord || null;
  const originCoord = origin?.coord || myCoord;
  // a busca procura perto da pessoa: GPS, ou o pedaço de mapa que ela está vendo, ou liga o GPS e espera
  // uns segundos, ou a última região guardada no aparelho (sem isso, "arena cachoeira" vira Cachoeira-BA)
  const geoRef = useRef(geo);
  geoRef.current = geo;
  const searchNear = useMemo(() => createNearResolver({
    getCoord: () => geoRef.current.pos?.coord || null,
    getMapCenter: () => {
      const m = mapRef.current?.map;
      if (!m || m.getZoom() < 9) return null;
      const c = m.getCenter();
      return [c.lng, c.lat];
    },
    startGps: () => geoRef.current.start(),
    gpsBlocked: () => !!(geoRef.current.denied || geoRef.current.error),
  }), []);
  useEffect(() => { if (myCoord) rememberRegion(myCoord); }, [myCoord]);

  // ------------------------------------------------------------------ cálculo das rotas
  // evitar pedágio, balsa e estrada de terra (opcionais)
  const avoidOpts = { avoidTolls: !!settings.avoidTolls, avoidFerries: !!settings.avoidFerries, avoidUnpaved: !!settings.avoidUnpaved };
  const avoidKey = `${avoidOpts.avoidTolls}|${avoidOpts.avoidFerries}|${avoidOpts.avoidUnpaved}`;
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
        origin: o, destination: d.coord, waypoints: st.map((s) => s.coord), ...avoidOpts, departAt, signal: ctrl.signal,
      }, (m) => setBusy(m));
      setRoutes(rs);
      setSelId(rs[0].id);
      setMode('routes');
      setPlannerFull(false);
      setTab('viagem');
      setSheet('mid');
      const all = rs.flatMap((r) => [r.coords[0], r.coords[r.coords.length - 1], ...r.coords.filter((_, i) => i % 50 === 0)]);
      setTimeout(() => mapRef.current?.fitBounds(bboxOf(all)), 50);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e.message || 'Não foi possível calcular a rota.');
    } finally {
      if (!ctrl.signal.aborted) setBusy('');
    }
  }, [originCoord, dest, stops, avoidKey, departAt]);

  const chooseDest = (place) => {
    setDest(place);
    if (!place.saved) setRecents((r) => [place, ...r.filter((x) => x.title !== place.title)].slice(0, 12));
    if (!originCoord) { geo.start(); setPlannerOpen(true); }
    calc(originCoord, place, stops);
  };

  // recalcula quando o usuário muda origem/paradas/pedágio no planejador
  const replan = (o, st) => { if (dest) calc(o ?? originCoord, dest, st ?? stops); };

  // marcar/desmarcar "evitar pedágio / balsa / terra" recalcula as rotas
  const avoidRef = useRef(avoidKey);
  useEffect(() => {
    if (avoidRef.current === avoidKey) return;
    avoidRef.current = avoidKey;
    if (dest && mode === 'routes') calc(originCoord, dest, stops);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avoidKey]);

  // ------------------------------------------------------------------ resumo por rota (custo, tempo)
  const fuel = vehicle.fuel;
  const summaries = useMemo(() => {
    const out = {};
    for (const r of routes) {
      const i = ins.get(r.id);
      const tp = tripPriceFor(fuel, i, anp, manualPrices);
      const trip = estimateTripFuel(r, vehicle, tp.price, fuel);
      const tollList = i.tollPlazas || i.features?.tolls;
      const tollCount = tollList ? tollList.filter((t) => t.charged !== false).length : undefined;
      const toll = tollEstimate(tollCount || 0, vehicle, prefs.tollFare);
      out[r.id] = {
        duration: adjustedDuration(r, vehicle), cost: trip.cost, liters: trip.liters, tripPrice: tp, trip,
        cameras: i.cameras ? i.cameras.length : i.features ? i.features.cameras.length : undefined,
        tolls: tollCount, tollCost: tollCount != null ? toll.cost : 0, tollMult: toll.mult,
        badKm: i.features ? i.features.roadSegs.filter((s) => s.kind !== 'obra').reduce((a, s) => a + s.length, 0) / 1000 : 0,
        dirtKm: (i.features ? i.features.roadSegs.filter((s) => s.kind === 'terra').reduce((a, s) => a + s.length, 0) : r.unpavedDist || 0) / 1000,
        ferries: r.ferries?.length || 0,
        risk: i.safety?.kmFederal >= 20 ? i.safety.level : undefined,
      };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, vehicle, fuel, anp, manualPrices, ins.version, prefs.tollFare]);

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
      if (!price || st.offset > 1500) continue; // só postos na beira da estrada
      const exact = isExactPrice(st.priceSource?.[fuel]);
      cands.push({
        id: st.id, along: st.along, coord: st.coord, price: exact ? price : price * 1.005, shownPrice: price, source: st.priceSource[fuel],
        label: `${st.name}${st.cityName ? ` — ${st.cityName}-${st.uf}` : ''}`, sub: [st.brand !== st.name ? st.brand : '', `à ${st.side}`, st.open24 ? '24h' : ''].filter(Boolean).join(' · '),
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

  // ------------------------------------------------------------------ copiloto: roteiro com paradas
  const makeItinerary = useCallback((r, depart, override = null) => {
    const i = ins.get(r.id);
    const s = summaries[r.id];
    if (!s) return null;
    const factor = s.duration / r.duration;
    const isSel = r.id === selId;
    let fuelStops;
    if (isSel && plan?.stops?.length) {
      fuelStops = plan.stops.map((st) => ({ along: st.station.along, liters: st.liters, cost: st.cost, station: st.station }));
    } else {
      fuelStops = syntheticFuelStops({
        total: r.geomDistance, kmPerL: s.trip?.kmPerL || 10, tank: vehicle.tank, startLiters: vehicle.level * vehicle.tank,
        reserveLiters: vehicle.tank * (vehicle.reservePct ?? 10) / 100, price: s.tripPrice?.price || 0,
      });
    }
    const candidates = buildStopCandidates({
      cities: i.cities || [], anpCities: i.anpCities || [],
      stations: isSel ? i.stations || [] : [], features: isSel ? i.features : null, truck,
    });
    try {
      return planItinerary({ route: r, factor, depart, kind, prefs: override ? { ...prefs, ...override } : prefs, fuelStops, candidates, tollCost: s.tollCost || 0, fuelCost: s.cost });
    } catch (e) {
      console.warn('copiloto', e);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ins.version, summaries, selId, plan, vehicle, truck, kind, prefs]);

  const itineraries = useMemo(() => {
    const out = {};
    const depart = departAt ? +departAt : minute * 60000 + 60000;
    for (const r of routes) out[r.id] = makeItinerary(r, depart);
    return out;
  }, [routes, makeItinerary, departAt, minute]);
  const selItin = sel ? itineraries[sel.id] : null;

  // ------------------------------------------------------------------ perguntas antes de montar o roteiro
  // Ao escolher o destino, pergunta se a pessoa quer dormir no caminho ou ir direto e o melhor horário
  // do almoço e da janta. Só pergunta o que faz sentido na viagem (pernoite só em viagem longa etc.).
  const tripKeyOf = (d, o) => (d?.coord ? `${d.coord.map((x) => x.toFixed(4)).join(',')}|${o?.coord ? o.coord.map((x) => x.toFixed(3)).join(',') : 'eu'}` : '');
  const tripKey = tripKeyOf(dest, origin);
  const askedTripRef = useRef('');
  const tripDepart = departAt ? +departAt : minute * 60000 + 60000;
  const tripAsk = useMemo(() => {
    if (!sel || !summaries[sel.id]) return null;
    const pro = kind === 'caminhao' || kind === 'onibus';
    const direct = makeItinerary(sel, tripDepart, { sleep: false });
    if (!direct) return null;
    const night = pro ? null : makeItinerary(sel, tripDepart, { sleep: true });
    const m = mealsInTrip(tripDepart, Math.max(direct.arrival, night?.arrival || 0));
    return { sleep: !!night && night.nights > 0, lunch: m.lunch, dinner: m.dinner };
  }, [sel, summaries, makeItinerary, tripDepart, kind]);
  useEffect(() => {
    if (mode !== 'routes' || !tripKey || askedTripRef.current === tripKey || !tripAsk || modal) return;
    askedTripRef.current = tripKey;
    if (tripAsk.sleep || tripAsk.lunch || tripAsk.dinner) setModal('trip');
  }, [mode, tripKey, tripAsk, modal]);
  const cardSummaries = useMemo(() => {
    const out = {};
    for (const r of routes) out[r.id] = { ...summaries[r.id], arrival: itineraries[r.id]?.stops.length ? itineraries[r.id].arrival : undefined };
    return out;
  }, [routes, summaries, itineraries]);

  // clima na hora em que você passa por cada trecho (Open-Meteo)
  const selFactor = sel && summaries[sel.id] ? summaries[sel.id].duration / sel.duration : 1;
  const weatherKey = sel && selItin ? `${sel.id}|${Math.round(selItin.depart / 1800e3)}|${Math.round(selItin.arrival / 1800e3)}` : '';
  useEffect(() => {
    if (!weatherKey || weather.key === weatherKey || mode === 'nav') return;
    const ctrl = new AbortController();
    const itin = selItin, route = sel, f = selFactor;
    setWeather({ key: weatherKey, status: 'loading', points: [] });
    const t = setTimeout(() => {
      routeWeather(route, (along) => timeAtAlong(itin, route, f, along), { signal: ctrl.signal })
        .then((points) => setWeather({ key: weatherKey, status: 'ok', points }))
        .catch(() => { if (!ctrl.signal.aborted) setWeather({ key: weatherKey, status: 'error', points: [] }); });
    }, 600);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherKey, mode]);
  const wxWarnings = useMemo(() => weatherWarnings(weather.points || []), [weather.points]);

  // durante a navegação: atualiza o clima do resto do caminho logo no início e a cada 20 min
  useEffect(() => {
    if (mode !== 'nav' || !sel || simRef.current) return;
    let ctrl = null;
    const route = sel, f = selFactor;
    const run = () => {
      const eng = engineRef.current;
      if (!eng || eng.route.id !== route.id || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
      const from = eng.along;
      const clock = routeClock(route, f);
      const base = clock.at(from);
      const itin = navItinRef.current;
      const now = Date.now();
      const timeAt = (along) => now + (clock.at(along) - base) * 1000
        + (itin?.stops || []).filter((s) => s.along > from + 300 && s.along < along).reduce((a, s) => a + s.dur * 1000, 0);
      ctrl?.abort();
      ctrl = new AbortController();
      routeWeather(route, timeAt, { signal: ctrl.signal, fromAlong: from })
        .then((points) => setWeather({ key: `${route.id}|nav|${now}`, status: 'ok', points, from }))
        .catch(() => {});
    };
    const first = setTimeout(run, 4000);
    const id = setInterval(run, 20 * 60000);
    return () => { clearTimeout(first); clearInterval(id); ctrl?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sel?.id]);

  // tempo agora onde você está (chip na tela inicial e na navegação)
  const hereCoord = mode === 'nav' ? navPos?.coord : myCoord;
  const hereKey = hereCoord ? `${hereCoord[0].toFixed(1)},${hereCoord[1].toFixed(1)}` : '';
  useEffect(() => {
    if (!hereKey || !online || sim) return;
    const w = wxHereRef.current;
    if (w && Date.now() - w.at < (w.key === hereKey ? 15 : 4) * 60000) return;
    const ctrl = new AbortController();
    const c = hereCoord;
    const t = setTimeout(() => {
      weatherHere(c, { signal: ctrl.signal }).then((data) => { if (data) setWxHere({ key: hereKey, at: Date.now(), data }); }).catch(() => {});
    }, 500);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hereKey, online, minute, sim]);

  // chuva onde você está: avisa por voz (no máximo a cada 45 min)
  useEffect(() => {
    if (mode !== 'nav' || sim || !wxHere?.data || settings.alertWeather === false) return;
    const d = wxHere.data;
    const now = Date.now();
    const last = wxSpoken.current;
    let text = '';
    if ((d.raining || d.severity >= 2) && now - last.rain > 45 * 60000) {
      last.rain = now;
      text = `Atenção: ${d.text.toLowerCase()} na região agora. Reduza a velocidade, aumente a distância e acenda os faróis.`;
    } else if (!d.raining && d.soon && d.soon.at - now < 40 * 60000 && now - last.soon > 60 * 60000 && now - last.rain > 45 * 60000) {
      last.soon = now;
      text = `Previsão de ${d.soon.storm ? 'tempestade' : 'chuva'} nos próximos ${Math.max(15, Math.round((d.soon.at - now) / 60000 / 5) * 5)} minutos.`;
    }
    if (text) setTimeout(() => speak(text, { kind: 'alert' }), 2500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wxHere, mode]);

  // trechos sem sinal (estimados longe das cidades + onde o sinal já caiu antes)
  const noSignal = useMemo(() => {
    if (!sel || !db) return [];
    try { return mergeNoSignal(likelyNoSignal(sel, db), knownNoSignal(sel, selIns.index)); } catch { return []; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, db]);

  // mapa da rota para usar sem internet
  const routeTiles = useMemo(() => (sel ? tilesForRoute(sel) : []), [sel]);
  const downloadMap = async () => {
    if (!sel) return;
    const id = sel.id;
    downloadRef.current?.abort();
    const ctrl = new AbortController();
    downloadRef.current = ctrl;
    setOffline((o) => ({ ...o, [id]: { status: 'downloading', done: 0, total: routeTiles.length, bytes: 0 } }));
    try {
      const { template } = await vectorTemplate();
      const r = await downloadTiles(routeTiles, template, {
        signal: ctrl.signal,
        onProgress: (p) => setOffline((o) => ({ ...o, [id]: { status: 'downloading', ...p } })),
      });
      if (r.failed > r.total * 0.2) throw new Error(`${r.failed} pedaços do mapa falharam. Tente de novo com uma conexão melhor.`);
      setOffline((o) => ({ ...o, [id]: { status: 'done', ...r } }));
      showToast('✓ Mapa da rota salvo no celular');
    } catch (e) {
      if (ctrl.signal.aborted) setOffline((o) => ({ ...o, [id]: { status: 'idle' } }));
      else setOffline((o) => ({ ...o, [id]: { status: 'error', error: e.message || 'Falha ao baixar o mapa.' } }));
    }
  };

  // ------------------------------------------------------------------ navegação
  const navTitle = dest?.title || 'destino';

  const handleNavEvent = useCallback((ev) => {
    if (ev.type === 'voice') speak(ev.text, { kind: 'instr' });
    else if (ev.type === 'alert') {
      // chuva "agora" já avisada pelo clima do local: não repete
      if (ev.item.kind === 'weather' && / agora$/.test(ev.item.label)) {
        const last = wxSpoken.current;
        if (Date.now() - last.rain < 15 * 60000) return;
        last.rain = Date.now();
      }
      beep(ev.item.kind === 'camera' ? 'radar' : 'alerta');
      vibrate(ev.item.kind === 'camera' ? [150, 80, 150] : [120]);
      setTimeout(() => speak(ev.text, { kind: 'alert' }), 450);
    } else if (ev.type === 'camPassed') {
      beep('passou');
    } else if (ev.type === 'overspeed') {
      beep('excesso');
      if (ev.camera) vibrate([80, 60, 80]);
    } else if (ev.type === 'arrived') {
      speak('Você chegou ao seu destino.');
      simRef.current?.stop();
      clearTrip();
      setSavedTrip(null);
      if (liveRef.current) updateLiveTrip(liveRef.current, { arrived: true }).catch(() => {});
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
    const coord = st.snapped || pos.coord;
    setNavPos((prev) => ({ coord, heading: st.roadBearing ?? pos.heading ?? prev?.heading ?? 0, speedKmh: st.speedKmh, nav: true }));
    const now = Date.now();
    const tick = lastTick.current;

    // jornada: tempo dirigindo sem pausa
    const log = driverLogRef.current;
    if (log) {
      const ev = log.update(st.speedKmh, pos.simulated ? now : pos.timestamp || now);
      if (ev) {
        const text = driverLogVoice(ev, log.kind, log.limit);
        if (text) { beep('alerta'); setTimeout(() => speak(text, { kind: 'alert' }), 400); }
        if (ev.type === 'rested') showToast('☕ Pausa registrada. Contagem zerada.');
      }
      if (now - tick.jornada > 5000) { tick.jornada = now; setJornada(log.status()); }
    }

    // detector de buracos recebe a posição e a velocidade
    const det = detectorRef.current;
    if (det) {
      det.setFix({ coord, speedKmh: st.speedKmh ?? (pos.speed != null ? pos.speed * 3.6 : null), heading: pos.heading, t: now });
      if (now - (tick.det || 0) > 3000) { tick.det = now; const ds = det.status(); setDetStatus({ ...ds, noSensor: !ds.samples && now - navStartRef.current > 10000 }); }
    }

    // sem internet: anota onde o sinal caiu (para avisar na próxima viagem)
    if (!pos.simulated && typeof navigator !== 'undefined' && navigator.onLine === false) recordNoSignal(coord);

    // família acompanhando ao vivo
    const live = liveRef.current;
    if (live && !pos.simulated && now - tick.live > 60000) {
      tick.live = now;
      const itin = navItinRef.current;
      const eta = now + (st.remainingTime + remainingStopTime(itin, st.along)) * 1000;
      updateLiveTrip(live, { coord, speedKmh: st.speedKmh, eta }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doRerouteRef = useRef(null);
  const doReroute = (pos) => doRerouteRef.current?.(pos);
  doRerouteRef.current = async (pos) => {
    const eng = engineRef.current;
    if (!eng || simRef.current || rerouting || Date.now() - lastReroute.current < 15000) return;
    lastReroute.current = Date.now();
    setRerouting(true);
    speak('Recalculando rota.', { kind: 'instr' });
    try {
      const r = await reroute(pos.coord, eng.route, avoidOpts);
      r.color = '#1a73e8';
      r.label = 'Rota atual';
      eng.setRoute(r, []);
      eng.speedLimits = new SpeedLimitProvider(r, { heavy: truck || kind === 'onibus' });
      setRoutes([r]);
      setSelId(r.id);
    } catch {
      showToast('Sem conexão para recalcular. Siga para a rota original.');
    } finally {
      setRerouting(false);
    }
  };

  // todos os alertas da navegação: mapa + comunidade + viagem (perigo, clima, paradas, caminhão, sem sinal)
  // radares e pedágios: lista oficial da ANTT + OpenStreetMap (valem mesmo se o OpenStreetMap não carregou)
  const navFeatures = () => (selIns.features || selIns.cameras || selIns.tollPlazas) && {
    ...(selIns.features || {}),
    cameras: selIns.cameras || selIns.features?.cameras || [],
    tolls: (selIns.tollPlazas || selIns.features?.tolls || []).filter((t) => t.charged !== false),
  };
  const navItems = (itin) => buildAlertItems(navFeatures(), selIns.reports || [], buildTripAlertItems({
    safety: selIns.safety, weatherWarnings: weather.key.startsWith(sel?.id + '|') ? wxWarnings : [], weatherFrom: weather.from || 0, itinerary: itin,
    weighbridges: truck ? selIns.features?.weighbridges || [] : [],
    conflicts: truck ? restrictionConflicts(selIns.features?.restrictions || [], vehicle) : [],
    noSignal,
    ferries: sel?.ferries || [],
  }));

  // atualiza os alertas da navegação quando os dados da rota chegam
  useEffect(() => {
    const eng = engineRef.current;
    if (mode !== 'nav' || !eng || !sel || eng.route.id !== sel.id) return;
    eng.setItems(navItems(navItinRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sel, selIns.features, selIns.cameras, selIns.tollPlazas, selIns.reports, selIns.safety, wxWarnings, noSignal]);

  // lombadas, pedágios e redutores conhecidos: o detector ignora impactos perto deles
  const bumpPoints = () => [
    ...(selIns.features?.bumps || []), ...(selIns.features?.tolls || []), ...(selIns.tollPlazas || []),
    ...(selIns.reports || []).filter((r) => r.type === 'lombada'),
  ].map((b) => b.coord).filter(Boolean);

  const stopSensors = () => { sensorsOff.current?.(); sensorsOff.current = null; detectorRef.current = null; setDetStatus(null); };

  const startSensors = (perm) => {
    stopSensors();
    if (perm === 'indisponivel') return;
    // no iPhone a permissão negada desliga o sensor; em outros aparelhos tenta mesmo assim (mostra "sem sensor" se nada chegar)
    if (perm === 'negado' && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
      showToast('Detector de buracos desligado: permissão do sensor negada. Ative em Ajustes → Safari → Movimento.', 5000);
      return;
    }
    const bumps = bumpPoints();
    const det = new PotholeDetector({
      nearBump: (c) => bumps.some((b) => haversine(b, c) < 40),
      onDetect: (ev) => {
        const { item, confirmedNow } = storeDetection(ev);
        setDetStatus(det.status());
        if (confirmedNow) {
          addReport({ type: 'buraco', coord: item.coord, heading: item.heading }).then(() => setReportsVersion((v) => v + 1)).catch(() => {});
          showToast('🕳️ Buraco confirmado na 2ª passagem e marcado no mapa');
        }
      },
      onRough: (seg) => storeRough(seg),
    });
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const r = e.rotationRate || {};
      det.feed({ t: Date.now(), ax: a.x, ay: a.y, az: a.z, rx: r.alpha || 0, ry: r.beta || 0, rz: r.gamma || 0 });
    };
    const onTouch = () => det.touch();
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('pointerdown', onTouch, { passive: true });
    detectorRef.current = det;
    sensorsOff.current = () => {
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('pointerdown', onTouch);
    };
  };

  const startNav = (simulate) => {
    if (!sel) return;
    unlockAudio();
    // iPhone: a permissão do sensor precisa ser pedida no toque do botão
    const motion = !simulate && settings.potholeAuto !== false ? requestMotionPermission() : null;
    const itin = makeItinerary(sel, Date.now());
    setNavItin(itin);
    navItinRef.current = itin;
    setEtaMode(itin?.stops.length ? 'stops' : 'drive');
    engineRef.current = new NavigationEngine(sel, {
      items: navItems(itin),
      speedLimits: new SpeedLimitProvider(sel, { heavy: truck || kind === 'onibus' }),
      settings,
      durationFactor: summaries[sel.id] ? summaries[sel.id].duration / sel.duration : 1,
      onEvent: handleNavEvent,
    });
    navStartRef.current = Date.now();
    wxSpoken.current = { rain: 0, soon: 0 };
    lastTick.current = { jornada: 0, live: 0, save: 0 };
    driverLogRef.current = settings.alertFatigue !== false ? new DriverLog({ kind, restEvery: prefs.restEvery, persist: !simulate }) : null;
    setJornada(driverLogRef.current?.status() || null);
    setMode('nav');
    setFollow(true);
    setModal(null);
    setNav(null);
    const arrive = itin?.stops.length ? ` Chegada prevista ${new Date(itin.arrival).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}, contando ${itin.stops.length} ${itin.stops.length > 1 ? 'paradas' : 'parada'}.` : '';
    speak(`Iniciando rota para ${navTitle}. ${fmtDuration(summaries[sel.id]?.duration || sel.duration).replace('h', 'horas').replace('min', 'minutos')}.${arrive}`);
    if (motion) motion.then(startSensors).catch(() => {});
    if (!simulate) {
      saveTrip({
        route: sel, dest, origin, stops, itinerary: itin, truck, features: selIns.features || null, stations: selIns.stations || null,
        startedAt: Date.now(),
      }).catch(() => {});
    }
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
    releaseAudio();
    const wasSim = !!simRef.current;
    const arrived = !!nav?.arrived || (nav && nav.remaining < 500);
    simRef.current?.stop();
    simRef.current = null;
    setSim(null);
    engineRef.current = null;
    driverLogRef.current?.save?.();
    driverLogRef.current = null;
    setJornada(null);
    const hadDetector = !!detectorRef.current;
    stopSensors();
    setNavItin(null);
    if (arrived && !wasSim) { clearTrip(); setSavedTrip(null); }
    if (liveRef.current && arrived) updateLiveTrip(liveRef.current, { arrived: true }).catch(() => {});
    setLiveTrip(null);
    // buracos que o celular sentiu: você confirma (ou descarta) antes de virarem alerta
    if (hadDetector) {
      const items = pendingReview(navStartRef.current);
      const rough = loadRough().filter((r) => r.t >= navStartRef.current);
      if (items.length) setReview({ items, rough });
    }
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

  // próxima parada do copiloto e chegada contando as paradas que faltam
  const navClock = useMemo(() => (mode === 'nav' && sel ? routeClock(sel, selFactor) : null), [mode, sel, selFactor]);
  const navAlongKey = nav ? Math.round(nav.along / 500) : 0;
  const { etaStops, stopsLeft, nextPlan } = useMemo(() => {
    if (mode !== 'nav' || !nav || !navItin) return {};
    const ahead = navItin.stops.filter((s) => s.along > nav.along + 300);
    const extra = ahead.reduce((a, s) => a + s.dur, 0);
    const n = ahead[0];
    let np = null;
    if (n && navClock) {
      const drive = Math.max(0, navClock.at(n.along) - navClock.at(nav.along));
      np = { label: PLAN_LABEL(n, !!navItin.law), place: (n.place?.name || 'na estrada').split(' — ')[0], dist: n.along - nav.along, time: Date.now() + drive * 1000 };
    }
    return { etaStops: new Date(Date.now() + (nav.remainingTime + extra) * 1000), stopsLeft: ahead.length, nextPlan: np };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, navAlongKey, navItin, navClock, nav && Math.round(nav.remainingTime / 60)]);

  // continuar a viagem salva (sem internet ou depois de fechar o app)
  const resumeTrip = () => {
    const t = savedTrip;
    if (!t) return;
    if (t.features) primeFeatureCache(t.route.id, t.features, !!t.truck);
    askedTripRef.current = tripKeyOf(t.dest, t.origin); // viagem já planejada: não pergunta de novo
    setOrigin(t.origin || null);
    setDest(t.dest || null);
    setStops(t.stops || []);
    setRoutes([t.route]);
    setSelId(t.route.id);
    setMode('routes');
    setTab('viagem');
    setSheet('mid');
    setSavedTrip(null);
    setTimeout(() => mapRef.current?.fitBounds(bboxOf(t.route.coords)), 80);
    showToast('Viagem restaurada. Toque em “Iniciar navegação”.', 4000);
  };

  const startLive = async () => {
    try {
      const eta = etaStops || nav?.eta || (selItin ? selItin.arrival : null);
      const r = await startLiveTrip({ dest: navTitle, destCoord: dest?.coord, eta });
      if (r) { setLiveTrip(r); showToast('🔴 Link ao vivo criado'); }
    } catch {
      showToast('Não foi possível criar o link ao vivo (sem internet ou tabela não criada).');
    }
  };

  const cityOf = (c) => {
    const m = db && nearestCity(db, c, 60);
    return m ? `Perto de ${m.nome}-${m.uf}` : `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`;
  };
  const answerReview = (d, yes) => {
    setDetectionStatus(d.id, yes ? 'confirmado' : 'descartado');
    if (yes) addReport({ type: 'buraco', coord: d.coord, heading: d.heading }).then(() => setReportsVersion((v) => v + 1)).catch(() => {});
    setReview((r) => (r ? { ...r, items: r.items.filter((x) => x.id !== d.id) } : r));
  };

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
    showToast(`${REPORT_TYPES[type].camera ? '' : REPORT_TYPES[type].icon + ' '}${REPORT_TYPES[type].label} informado. Obrigado!`);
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
    if (kind === 'camera') return (selIns.cameras || f?.cameras || []).find((s) => s.id === id);
    if (kind === 'toll') return (selIns.tollPlazas || f?.tolls || []).find((s) => s.id === id);
    if (kind === 'weighbridge') return f?.weighbridges?.find((s) => s.id === id);
    if (kind === 'danger') return selIns.safety?.hotspots.find((s) => s.id === id);
    if (kind === 'plan') return (navItin || selItin)?.stops.find((s) => s.id === id);
    if (kind === 'bump') return f?.bumps.find((s) => s.id === id);
    if (kind === 'hazard') return f?.hazards.find((s) => s.id === id);
    if (kind === 'road') return f?.roadSegs.find((s) => s.id === id);
    if (kind === 'ferry') return (sel?.ferries || []).find((s) => s.id === id);
    if (kind === 'report') return (selIns.reports || []).find((s) => s.id === id);
    return null;
  };
  const onPoi = (id, kind) => {
    const item = findPoi(id, kind);
    if (item) setModal({ poi: item, kind });
  };
  // ------------------------------------------------------------------ marcar o lugar no mapa
  const PICK_TEXT = {
    dest: { where: 'o lugar aonde você quer ir', ok: 'Ir para cá' },
    origin: { where: 'o ponto de partida', ok: 'Sair daqui' },
    stop: { where: 'a parada', ok: 'Parar aqui' },
  };
  const startPick = (kind, index = 0) => {
    setPickMap({ kind, index });
    const m = mapRef.current?.map;
    if (m && m.getZoom() < 12) m.easeTo({ center: myCoord || m.getCenter(), zoom: 15, duration: 600 });
  };
  const confirmPick = async () => {
    const m = mapRef.current?.map;
    const p = pickMap;
    if (!m || !p) return;
    const c = m.getCenter();
    const coord = [+c.lng.toFixed(6), +c.lat.toFixed(6)];
    setPickMap(null);
    const r = await reverseGeocode(coord);
    const place = r.source === 'coord'
      ? { id: `pt-${coord.join(',')}`, title: 'Ponto marcado no mapa', subtitle: r.title, coord, icon: '📍', source: 'map' }
      : { ...r, id: `pt-${coord.join(',')}`, coord, icon: '📍', subtitle: ['Marcado no mapa', r.subtitle].filter(Boolean).join(' · ') };
    if (p.kind === 'origin') { setOrigin(place); replan(coord); }
    else if (p.kind === 'stop') { const st = stops.map((x, j) => (j === p.index ? place : x)); setStops(st); replan(null, st); }
    else chooseDest(place);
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
    hotspots: selIns.safety?.hotspots || [], itinStops: (mode === 'nav' ? navItin : selItin)?.stops || [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [routes, selId, mode, ins.version, fuel, JSON.stringify(show), origin, dest, stops, plan, navItin, selItin]);

  const userMarker = mode === 'nav' ? navPos : geo.pos ? { coord: geo.pos.coord, heading: geo.pos.heading || 0 } : null;
  const followCam = useMemo(() => (mode === 'nav' && follow ? { northUp } : null), [mode, follow, northUp]);
  // o mapa acompanha as cores do app: claro de dia, escuro à noite
  const styleKey = !settings.mapStyle || settings.mapStyle === 'mapa' || settings.mapStyle === 'noturno' || settings.mapStyle === 'claro' ? (theme === 'noite' ? 'noturno' : 'mapa') : settings.mapStyle;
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

  // painel da viagem: arraste para cima/baixo (ou toque na alça)
  const sheetRef = useRef(null);
  const dragRef = useRef(null);
  const sheetDrag = {
    onPointerDown: (e) => {
      if (window.innerWidth >= 900 || !sheetRef.current) return;
      dragRef.current = { y0: e.clientY, h0: sheetRef.current.offsetHeight, t0: performance.now(), moved: false, id: e.pointerId };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      const d = dragRef.current;
      if (!d || !sheetRef.current) return;
      const dy = e.clientY - d.y0;
      if (!d.moved && Math.abs(dy) < 6) return;
      d.moved = true;
      const max = window.innerHeight - 8;
      sheetRef.current.style.transition = 'none';
      sheetRef.current.style.height = `${Math.max(150, Math.min(max, d.h0 - dy))}px`;
    },
    onPointerUp: (e) => {
      const d = dragRef.current;
      dragRef.current = null;
      const el = sheetRef.current;
      if (!d || !el || !d.moved) return;
      const h = el.offsetHeight, H = window.innerHeight;
      const v = (d.y0 - e.clientY) / Math.max(1, performance.now() - d.t0); // px/ms, + = para cima
      el.style.transition = '';
      el.style.height = '';
      const snaps = [['min', 240], ['mid', H * 0.48], ['max', H - 8]];
      let target = snaps.reduce((a, b) => (Math.abs(b[1] - h) < Math.abs(a[1] - h) ? b : a))[0];
      if (v > 0.5) target = h < H * 0.45 ? 'mid' : 'max';
      else if (v < -0.5) target = h > H * 0.52 ? 'mid' : 'min';
      setSheet(target);
      // evita que o "click" do fim do arraste mude o painel de novo
      const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 50);
    },
  };
  sheetDrag.onPointerCancel = sheetDrag.onPointerUp;

  const tabCtx = sel ? {
    route: sel, ins: selIns, vehicle, setVehicle, trip: summaries[sel.id]?.trip, tripPrice: summaries[sel.id]?.tripPrice,
    duration: summaries[sel.id]?.duration ?? sel.duration, durationFactor: summaries[sel.id] ? summaries[sel.id].duration / sel.duration : 1,
    plan, anp, anpMissing, setTab: (t) => setTab(TAB_ALIAS[t] || t), departAt, setDepartAt, wxWarnings: weather.key === weatherKey ? wxWarnings : [],
    setManualPrice: (f, v) => setManualPrices((m) => ({ ...m, [f]: v })),
    onFocus: focus, onPoi, onRetry: () => ins.retry(sel.id),
    // copiloto
    itinerary: selItin, prefs, setPrefs, kind, truck, onTripQuestions: () => setModal('trip-all'),
    originName: origin?.title || 'Sua localização', destName: dest?.title || 'Destino',
    tolls: { count: summaries[sel.id]?.tolls || 0, mult: summaries[sel.id]?.tollMult ?? 1 },
    offline: offline[sel.id], noSignal, onDownload: downloadMap, onCancelDownload: () => downloadRef.current?.abort(), tileCount: routeTiles.length,
    // segurança
    safety: selIns.safety, weather: weather.key === weatherKey ? weather : { status: 'loading' },
    onShare: () => setModal('share'), onSos: () => setModal('sos'),
    hospitals: selIns.features?.hospitals || [], cities: selIns.cities || [],
  } : null;

  const tabParts = TAB_PARTS[TAB_ALIAS[tab] || tab] || TAB_PARTS.viagem;
  const myLocOption = myCoord ? [{ id: 'me', title: 'Sua localização', subtitle: 'GPS', coord: myCoord, icon: '🎯', me: true }] : [];

  return (
    <div className={`app mode-${mode}${pickMap ? ' picking' : ''}`}>
      <MapView
        ref={mapRef}
        styleKey={styleKey}
        dark={DARK_STYLES.has(styleKey)}
        data={mapData}
        user={userMarker}
        follow={followCam}
        onPoiClick={onPoi}
        onRouteClick={(id) => { if (mode === 'routes') setSelId(id); }}
        onLongPress={onLongPress}
        onUserMove={() => { if (mode === 'nav') setFollow(false); }}
        trafficKey={cfg.tomtomKey}
        showTraffic={settings.showTraffic}
        userIcon={settings.userIcon || (truck ? 'caminhao' : 'seta')}
      />

      {pickMap ? (
        <div className="pick-ui">
          <div className="pick-hint"><b>Arraste o mapa até {PICK_TEXT[pickMap.kind].where}.</b><small>O ponto fica embaixo do alfinete. Use dois dedos para aproximar.</small></div>
          <div className="pick-pin" aria-hidden="true">
            <svg width="44" height="56" viewBox="0 0 44 56"><path d="M22 54C22 54 4 33 4 21a18 18 0 1 1 36 0c0 12-18 33-18 33z" fill="#e11d48" stroke="#fff" strokeWidth="3" /><circle cx="22" cy="21" r="7" fill="#fff" /></svg>
            <i className="pick-dot" />
          </div>
          <div className="pick-bar">
            <button className="btn ghost" onClick={() => setPickMap(null)}>Cancelar</button>
            <button className="btn primary" onClick={confirmPick}>{PICK_TEXT[pickMap.kind].ok}</button>
          </div>
        </div>
      ) : null}

      {mode !== 'nav' && (
        <div className="top">
          {mode === 'explore' && frozenTo ? (
            <div className="note warn frozen-link">
              <b>Este link é de uma versão antiga do VIAZ e não recebe as correções.</b> Use sempre o link oficial:
              {' '}<button className="link" onClick={() => openExternal(frozenTo)}>{frozenTo.replace('https://', '')}</button>
              <small>No iPhone: abra o link oficial no Safari, apague o ícone antigo do VIAZ e adicione de novo à Tela de Início.</small>
            </div>
          ) : null}
          {mode === 'explore' && !plannerOpen ? (
            <div className="search-card">
              <PlaceInput placeholder="Para onde vamos?" icon={<LogoMark size={30} />} value={dest} near={searchNear} recents={recents} saved={saved} onSelect={chooseDest} onPickMap={() => startPick('dest')} />
              <button className="icon-btn" onClick={() => setModal('settings')} title="Ajustes"><UiIcon name="gear" /></button>
            </div>
          ) : mode === 'routes' && dest && routes.length && !plannerFull ? (
            <div className="planner compact">
              <div className="pl-head">
                <button className="pl-back" onClick={clearAll} aria-label="Voltar"><UiIcon name="back" size={22} /></button>
                <button className="pl-sum" onClick={() => setPlannerFull(true)} aria-label="Mudar origem, destino, paradas ou o que evitar">
                  <span><i className="pl-dot from" />{origin?.title || 'Sua localização'}</span>
                  <span><i className="pl-dot to" />{dest.title}{stops.length ? <small> · {stops.length} {stops.length > 1 ? 'paradas' : 'parada'}</small> : null}</span>
                  {settings.avoidTolls || settings.avoidFerries || settings.avoidUnpaved ? (
                    <small className="pl-sum-avoid">Evitando {[settings.avoidTolls && 'pedágio', settings.avoidFerries && 'balsa', settings.avoidUnpaved && 'terra'].filter(Boolean).join(', ')}</small>
                  ) : null}
                </button>
                <button className="pl-edit" onClick={() => setPlannerFull(true)}>Editar</button>
              </div>
            </div>
          ) : (
            <div className="planner">
              <div className="pl-head">
                <button className="pl-back" onClick={clearAll} aria-label="Voltar"><UiIcon name="back" size={22} /></button>
                <b>Sua viagem</b>
                {mode === 'routes' && routes.length ? <button className="pl-edit" onClick={() => setPlannerFull(false)}>Pronto</button> : null}
                <button className="pl-swap" title="Inverter origem e destino" onClick={() => { if (!dest) return; const o = origin || (myCoord ? { title: 'Sua localização', coord: myCoord } : null); if (!o) return; setOrigin(dest); setDest(o); calc(dest.coord, o, [...stops].reverse()); }}><UiIcon name="swap" size={20} /></button>
              </div>
              <div className="pl-box">
                <div className="pl-row">
                  <PlaceInput placeholder="De onde você sai?" icon={<i className="pl-dot from" />} value={origin || (myCoord ? { title: 'Sua localização' } : null)} near={searchNear}
                    recents={recents} saved={saved} extraOptions={myLocOption} onPickMap={() => startPick('origin')}
                    onSelect={(p) => { const o = p.me ? null : p; setOrigin(o); replan(p.coord); }}
                    onClear={() => setOrigin(null)} />
                </div>
                {stops.map((s, i) => (
                  <div className="pl-row" key={i}>
                    <PlaceInput placeholder={`Parada ${i + 1}`} icon={<i className="pl-dot stop">{i + 1}</i>} value={s} near={searchNear} saved={saved} onPickMap={() => startPick('stop', i)} onSelect={(p) => { const st = stops.map((x, j) => (j === i ? p : x)); setStops(st); replan(null, st); }} />
                    <button className="pl-del" aria-label={`Tirar parada ${i + 1}`} onClick={() => { const st = stops.filter((_, j) => j !== i); setStops(st); replan(null, st); }}><UiIcon name="close" size={18} /></button>
                  </div>
                ))}
                <div className="pl-row">
                  <PlaceInput placeholder="Para onde vamos?" icon={<i className="pl-dot to" />} value={dest} near={searchNear} recents={recents} saved={saved} onSelect={chooseDest} autoFocus={!dest} onPickMap={() => startPick('dest')} />
                </div>
              </div>
              <div className="pl-opts">
                {stops.length < 3 && dest ? <button className="opt" onClick={() => setModal({ addStop: true })}><UiIcon name="plus" size={16} /> Parada</button> : null}
                <button className="opt" onClick={() => setModal('settings')}><UiIcon name="car" size={16} /> {FUEL_TYPES[vehicle.fuel].short}</button>
              </div>
              <div className="pl-avoid" role="group" aria-label="Evitar no caminho">
                <span>Evitar</span>
                {[['avoidTolls', 'Pedágio'], ['avoidFerries', 'Balsa'], ['avoidUnpaved', 'Terra']].map(([k, label]) => (
                  <button key={k} className={'opt' + (settings[k] ? ' on' : '')} aria-pressed={!!settings[k]} onClick={() => setSettings((st) => ({ ...st, [k]: !st[k] }))}>
                    {settings[k] ? <UiIcon name="check" size={15} /> : null}{label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {busy ? <div className="busy"><span className="spinner small" /> {busy}</div> : null}
          {error ? <div className="note error">{error}</div> : null}
          {geo.error && !origin ? <div className="note warn">{geo.error}{geo.denied ? <LocationHelp onOpenSettings={geo.openSettings} /> : null}</div> : null}
        </div>
      )}

      {mode !== 'nav' && (() => {
        const fabs = (
          <div className={'fabs' + (mode === 'routes' ? ' with-sheet ' + sheet : ' inline')}>
            <button className="fab" onClick={() => setModal('layers')} title="Tipo de mapa e camadas"><UiIcon name="layers" /></button>
            <button className="fab locate" onClick={locate} title="Minha localização"><UiIcon name="locate" /></button>
            <button className="fab report" onClick={() => setModal('report')} title="Informar alerta"><UiIcon name="alert" /></button>
            {mode === 'explore' ? <button className="fab sos" onClick={() => setModal('sos')} title="Emergência (SOS)">SOS</button> : null}
          </div>
        );
        if (mode !== 'explore') return fabs;
        return (
          <div className="explore-bottom">
            {fabs}
            {savedTrip ? (
              <div className="resume-card">
                <div><b>Continuar viagem</b><small>para {savedTrip.dest?.title || 'o destino'} · rota e alertas salvos no celular</small></div>
                <div className="row gap">
                  <button className="btn small primary" onClick={resumeTrip}>Continuar</button>
                  <button className="btn small ghost" onClick={() => { clearTrip(); setSavedTrip(null); }}>Descartar</button>
                </div>
              </div>
            ) : null}
            <HomePanel db={db} anp={anp} coord={myCoord} fuel={fuel} recents={recents} onPick={chooseDest} weather={wxHere?.data}
              saved={saved} onSavedDefine={(t) => setModal({ salvos: true, definir: t })} onSavedManage={() => setModal({ salvos: true })}
              collapsed={!!settings.homeCollapsed} onToggle={() => setSettings({ ...settings, homeCollapsed: !settings.homeCollapsed })}
              onFeedback={() => setModal('feedback')} />
          </div>
        );
      })()}

      {mode === 'routes' && sel && tabCtx && (
        <div className={'sheet ' + sheet} ref={sheetRef}>
          <div className="sheet-handle" {...sheetDrag}>
            <button className="grip" onClick={() => setSheet(sheet === 'max' ? 'mid' : sheet === 'mid' ? 'max' : 'mid')} aria-label={sheet === 'max' ? 'Diminuir painel' : 'Aumentar painel'}><i /></button>
          </div>
          <RouteCards routes={routes} selectedId={selId} onSelect={(id) => { setSelId(id); if (sheet === 'min') setSheet('mid'); }} summaries={cardSummaries} />
          {(() => {
            const left = sel ? avoidCheck(sel, avoidOpts) : [];
            const note = sel?.avoidNote || (left.length ? `Esta rota ainda passa por ${left.join(' e ')}: não achamos outro caminho.` : '');
            return note ? <div className="note warn avoid-note">{note}</div> : null;
          })()}
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={(TAB_ALIAS[tab] || tab) === k} className={(TAB_ALIAS[tab] || tab) === k ? 'on' : ''} onClick={() => { setTab(k); if (sheet === 'min') setSheet('mid'); }}>{label}</button>)}
          </div>
          <div className="sheet-body" key={TAB_ALIAS[tab] || tab}>
            <div className="tab-stack">{tabParts.map((C, i) => <C key={i} ctx={tabCtx} />)}</div>
          </div>
          <div className="sheet-actions">
            <button className="btn ghost sim" onClick={() => startNav(true)} title="Ver a viagem andando sozinha"><UiIcon name="play" size={16} /> Simular</button>
            {dest ? (() => {
              const s = findSaved(saved, dest.coord) || (dest.salvoId ? saved.find((x) => x.id === dest.salvoId) : null);
              return <button className={'btn ghost icon star' + (s ? ' on' : '')} onClick={() => setModal({ salvar: dest })} title={s ? `Salvo como ${s.nome}` : 'Salvar este destino'} aria-label={s ? `Salvo como ${s.nome}` : 'Salvar este destino'}>{s ? '★' : '☆'}</button>;
            })() : null}
            <button className="btn ghost icon" onClick={() => setModal('share')} title="Compartilhar viagem" aria-label="Compartilhar viagem"><UiIcon name="share" size={20} /></button>
            <button className="btn primary" onClick={() => startNav(false)}><UiIcon name="nav" size={18} /> Iniciar</button>
          </div>
        </div>
      )}

      {mode === 'nav' && (
        <NavHUD
          nav={nav} destTitle={navTitle} onEnd={endNav} onReport={() => setModal('report')}
          voiceMode={voiceMode} onVoiceMode={(m) => setSettings((st) => ({ ...st, voiceMode: m }))}
          follow={follow} onRecenter={() => setFollow(true)}
          onOverview={() => { setFollow(false); mapRef.current?.resetView(); if (sel) mapRef.current?.fitBounds(bboxOf(sel.coords), 60); }}
          sim={sim} onSimSpeed={setSimSpeed} rerouting={rerouting} nextStation={nextStation} fuelLabel={FUEL_TYPES[fuel].short.toLowerCase()}
          northUp={northUp} onToggleNorth={() => setNorthUp((n) => !n)}
          etaStops={etaStops} stopsLeft={stopsLeft} nextPlan={nextPlan} etaMode={etaMode}
          onToggleEta={() => setEtaMode((m) => (m === 'stops' ? 'drive' : 'stops'))}
          jornada={jornada} online={online} detector={detStatus} onSos={() => setModal('sos')} onShare={() => setModal('share')}
          weather={wxHere?.data} liveOn={!!liveTrip}
        />
      )}

      {modal === 'settings' && <Settings settings={settings} setSettings={setSettings} vehicle={vehicle} setVehicle={setVehicle} onClose={() => setModal(null)} anp={anp} onTestSensor={() => setModal('sensor')}
        onFeedback={() => setModal('feedback')} onWelcome={() => setModal('welcome')} />}
      {modal === 'feedback' && (
        <FeedbackSheet onClose={() => setModal(null)} settings={settings}
          trip={dest ? `${origin?.title || 'Sua localização'} → ${dest.title}${sel ? ` · ${Math.round(sel.distance / 1000)} km · ${sel.provider || 'osrm'}` : ''}${mode === 'nav' ? (simRef.current ? ' · simulando' : ' · navegando') : ''}` : ''}
          gps={geo.denied ? 'localização bloqueada' : geo.pos ? `precisão ±${Math.round(geo.pos.accuracy ?? 0)} m${geo.pos.speedDerived ? ' · velocidade calculada' : ''}` : geo.error || 'sem posição ainda'} />
      )}
      {(modal === 'welcome' || (!settings.welcomeSeen && !modal && mode === 'explore' && !dest)) && (
        <WelcomeSheet geo={geo} onClose={() => { setSettings((st) => ({ ...st, welcomeSeen: true })); setModal(null); }}
          onFeedback={() => { setSettings((st) => ({ ...st, welcomeSeen: true })); setModal('feedback'); }} />
      )}
      {modal === 'sensor' && <SensorTest onClose={() => setModal(null)} />}
      {(modal === 'sos' || modal === 'share') && (
        <SosSheet onClose={() => setModal(null)} startWithShare={modal === 'share'}
          coord={navPos?.coord || myCoord} road={nav?.step?.name || ''} contact={{ name: settings.sosName, phone: settings.sosPhone }}
          hospitals={selIns.features?.hospitals || []} dest={dest?.title} eta={etaStops || nav?.eta || selItin?.arrival} speedKmh={nav?.speedKmh}
          liveUrl={liveTrip?.url} onStartLive={startLive} liveAvailable={liveEnabled()} />
      )}
      {review && <ReviewSheet items={review.items} rough={review.rough} onAnswer={answerReview} onClose={() => setReview(null)} cityOf={cityOf} />}
      {(modal === 'trip' || modal === 'trip-all') && sel && selItin ? (
        <TripQuestions destName={dest?.title || 'o destino'} prefs={prefs} kind={kind}
          ask={modal === 'trip-all' ? { sleep: kind !== 'caminhao' && kind !== 'onibus', lunch: true, dinner: true } : tripAsk || {}}
          preview={(o) => makeItinerary(sel, tripDepart, o)}
          onSave={(patch) => { setPrefs({ ...prefs, ...patch }); setModal(null); setTab('viagem'); setSheet('mid'); showToast('Roteiro montado do seu jeito.'); }}
          onClose={() => setModal(null)} />
      ) : null}
      {modal === 'layers' && <LayerSheet settings={settings} setSettings={setSettings} onClose={() => setModal(null)} hasTraffic={!!cfg.tomtomKey} />}
      {(modal === 'report' || modal?.report) && (
        <ReportSheet onPick={report} onClose={() => setModal(null)} shared={sharingEnabled()}
          where={mode === 'nav' ? 'Será marcado na sua posição atual, no seu sentido' : modal?.point ? 'No ponto escolhido no mapa' : 'Na sua localização (ou no centro do mapa)'} />
      )}
      {modal?.addStop && (
        <div className="sheet-modal" onClick={() => setModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h3>Adicionar parada</h3><button className="x" onClick={() => setModal(null)}>✕</button></div>
            <PlaceInput placeholder="Cidade, endereço ou lugar" icon="🟠" near={searchNear} saved={saved} autoFocus onSelect={(p) => { const st = [...stops, p]; setStops(st); setModal(null); replan(null, st); }} />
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
              <button className="btn ghost" onClick={() => setModal({ salvar: { ...(modal.place || { title: 'Ponto no mapa' }), coord: modal.point } })}>☆ Salvar este lugar</button>
              <button className="btn ghost" onClick={() => setModal({ ...modal, report: true })}>⚠️ Informar alerta aqui</button>
            </div>
          </div>
        </div>
      )}
      {modal?.salvar && (
        <SaveSheet place={modal.salvar} saved={saved} setSaved={setSaved} onClose={() => setModal(null)}
          onDone={(nome) => { setModal(null); showToast(nome ? `Salvo como ${nome}` : 'Tirado dos lugares salvos'); }} />
      )}
      {modal?.salvos && (
        <SavedSheet saved={saved} setSaved={setSaved} near={searchNear} startDefine={modal.definir || null}
          onClose={() => setModal(null)} onGo={(p) => { setModal(null); chooseDest(p); }} />
      )}
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
