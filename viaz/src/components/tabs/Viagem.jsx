import { Fragment, useState } from 'react';
import { fmtBRL, fmtClock, fmtDayClock, fmtDist, fmtDuration, fmtLiters, fmtPrice } from '../../lib/format.js';
import { STOP_TYPES } from '../../services/itinerary.js';
import { estimateMB } from '../../services/offline.js';
import { RadarIcon } from '../RadarIcon.jsx';

const MEAL_NAME = { 'almoço': 'Almoço', jantar: 'Jantar' };
const KIND_PT = { posto: 'posto', restaurante: 'restaurante', hotel: 'hotel', descanso: 'área de descanso', patio: 'pátio de caminhões' };

function stopTitle(s, truck) {
  const parts = [];
  if (s.types.includes('sleep')) parts.push(truck ? 'Descanso diário' : 'Pernoite');
  if (s.types.includes('meal')) parts.push(MEAL_NAME[s.mealKey] || 'Refeição');
  if (s.types.includes('fuel')) parts.push('Abastecer');
  if (s.types.includes('rest') && !s.types.includes('sleep') && !s.types.includes('meal')) parts.push(truck ? 'Pausa obrigatória' : 'Pausa para descansar');
  return parts.join(' + ');
}

function nextAt(h) {
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}

function DepartPicker({ departAt, setDepartAt }) {
  const [custom, setCustom] = useState(false);
  const opts = [null, nextAt(5), nextAt(7), nextAt(22)];
  const same = (a, b) => (a == null && b == null) || (a && b && Math.abs(+a - +b) < 60000);
  const label = (d) => (d == null ? 'Agora' : fmtDayClock(d));
  const toLocal = (d) => { const x = new Date(d || Date.now()); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  return (
    <div className="cp-depart">
      <span className="cp-lbl">Saída</span>
      <div className="chips">
        {opts.map((d, i) => <button key={i} className={'chip' + (same(departAt, d) && !custom ? ' on' : '')} onClick={() => { setCustom(false); setDepartAt(d); }}>{label(d)}</button>)}
        <button className={'chip' + (custom || (departAt && !opts.some((o) => same(o, departAt))) ? ' on' : '')} onClick={() => setCustom(true)}>Outro horário</button>
      </div>
      {custom ? <input className="input" type="datetime-local" value={toLocal(departAt)} onChange={(e) => e.target.value && setDepartAt(new Date(e.target.value))} /> : null}
    </div>
  );
}

function Stepper({ value, set, min = 1, max = 9 }) {
  return (
    <div className="stepper">
      <button onClick={() => set(Math.max(min, value - 1))} aria-label="menos">−</button>
      <b>{value}</b>
      <button onClick={() => set(Math.min(max, value + 1))} aria-label="mais">+</button>
    </div>
  );
}

function Seg({ value, options, set }) {
  return <div className="seg">{options.map(([v, l]) => <button key={String(v)} className={value === v ? 'on' : ''} onClick={() => set(v)}>{l}</button>)}</div>;
}

const hourLabel = (h) => `${Math.floor(h)}h${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, '0') : ''}`;

/** Resumo das escolhas de pernoite e refeições (ex.: "Ir direto · almoço 12h · janta 19h"). */
export function tripChoices(prefs, kind, nights = null) {
  const pro = kind === 'caminhao' || kind === 'onibus';
  const parts = [pro ? 'Descanso da lei' : !prefs.sleep ? 'Ir direto, sem pernoite' : nights === 0 ? 'Sem pernoite nesta viagem' : `Dormir no caminho (${hourLabel(prefs.sleepAt)})`];
  const lunch = prefs.meals !== false ? prefs.lunchAt : null;
  const dinner = prefs.meals !== false ? prefs.dinnerAt : null;
  parts.push(lunch != null ? `almoço ${hourLabel(lunch)}` : 'sem almoço');
  parts.push(dinner != null ? `janta ${hourLabel(dinner)}` : 'sem janta');
  return parts.join(' · ');
}

const money = (v, def) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n >= 0 ? n : def; };

function Prefs({ prefs, setPrefs, kind }) {
  const set = (patch) => setPrefs({ ...prefs, ...patch });
  const pro = kind === 'caminhao' || kind === 'onibus';
  return (
    <div className="cp-prefs">
      <div className="pref-row"><span>Pessoas na viagem</span><Stepper value={prefs.passengers} set={(v) => set({ passengers: v })} /></div>
      {!pro ? (
        <div className="pref-row col"><span>Pausa para descansar a cada</span><Seg value={prefs.restEvery} options={[[2, '2 h'], [3, '3 h'], [4, '4 h']]} set={(v) => set({ restEvery: v })} /></div>
      ) : null}
      <label className="toggle"><input type="checkbox" checked={prefs.meals} onChange={(e) => set({ meals: e.target.checked, ...(e.target.checked && prefs.lunchAt == null && prefs.dinnerAt == null ? { lunchAt: 12, dinnerAt: 19 } : {}) })} /><span>Parar para almoçar e jantar</span></label>
      {prefs.meals ? (
        <div className="pref-row col"><span>Almoço por volta das / janta por volta das</span>
          <div className="row gap">
            <Seg value={prefs.lunchAt ?? null} options={[[11, '11h'], [12, '12h'], [13, '13h'], [14, '14h'], [null, 'Não']]} set={(v) => set({ lunchAt: v })} />
            <Seg value={prefs.dinnerAt ?? null} options={[[18, '18h'], [19, '19h'], [20, '20h'], [21, '21h'], [null, 'Não']]} set={(v) => set({ dinnerAt: v })} />
          </div>
        </div>
      ) : null}
      <label className="toggle"><input type="checkbox" checked={prefs.sleep} onChange={(e) => set({ sleep: e.target.checked })} /><span>{pro ? 'Descanso diário à noite' : 'Dormir no caminho (não dirigir de madrugada)'}</span></label>
      {prefs.sleep ? (
        <div className="pref-row col"><span>Parar às / seguir às</span>
          <div className="row gap">
            <Seg value={prefs.sleepAt} options={[[20, '20h'], [21, '21h'], [22, '22h'], [23, '23h']]} set={(v) => set({ sleepAt: v })} />
            <Seg value={prefs.wakeAt} options={[[4, '4h'], [5, '5h'], [6, '6h'], [7, '7h']]} set={(v) => set({ wakeAt: v })} />
          </div>
        </div>
      ) : null}
      {!pro ? <div className="pref-row col"><span>No máximo dirigindo por dia</span><Seg value={prefs.maxDriveDay} options={[[8, '8 h'], [10, '10 h'], [12, '12 h'], [14, '14 h']]} set={(v) => set({ maxDriveDay: v })} /></div> : null}
      {kind === 'caminhao' ? <label className="toggle"><input type="checkbox" checked={prefs.cabSleep} onChange={(e) => set({ cabSleep: e.target.checked })} /><span>Dormir na cabine (sem hotel)</span></label> : null}
      <div className="grid3">
        <label className="field"><span>Refeição (R$/pessoa)</span><input inputMode="decimal" defaultValue={prefs.mealCost} onBlur={(e) => set({ mealCost: money(e.target.value, prefs.mealCost) })} /></label>
        <label className="field"><span>Hotel (R$/noite)</span><input inputMode="decimal" defaultValue={prefs.hotelCost} onBlur={(e) => set({ hotelCost: money(e.target.value, prefs.hotelCost) })} /></label>
        <label className="field"><span>Pedágio médio (R$, carro)</span><input inputMode="decimal" defaultValue={prefs.tollFare} onBlur={(e) => set({ tollFare: money(e.target.value, prefs.tollFare) })} /></label>
      </div>
    </div>
  );
}

function OfflineCard({ offline, noSignal, onDownload, onCancel, tileCount }) {
  const st = offline || {};
  return (
    <div className="cp-card">
      <h4>📵 Sem sinal no caminho</h4>
      {noSignal?.length ? (
        <ul className="plain">
          {noSignal.slice(0, 5).map((s) => (
            <li key={s.from}>km {Math.round(s.from / 1000)} a {Math.round(s.to / 1000)} · {fmtDist(s.length)} {s.kind === 'registrado' ? <b className="tag-red">sinal já caiu aqui</b> : <small className="muted">(longe de cidades)</small>}</li>
          ))}
        </ul>
      ) : <p className="muted small">Nenhum trecho longo longe de cidades nesta rota.</p>}
      {st.status === 'done' ? (
        <p className="ok-line">✓ Mapa da rota salvo no celular ({st.done} pedaços, {Math.max(1, Math.round(st.bytes / 1048576))} MB). A navegação funciona mesmo sem internet.</p>
      ) : st.status === 'downloading' ? (
        <div className="loading-line">
          <span>Baixando o mapa da rota… {st.done}/{st.total}</span>
          <div className="bar"><i style={{ width: `${Math.round((st.done / Math.max(1, st.total)) * 100)}%` }} /></div>
          <button className="link" onClick={onCancel}>Cancelar</button>
        </div>
      ) : (
        <>
          <p className="muted small">Baixe o mapa da rota antes de sair (de preferência no Wi-Fi). Sem sinal, o VIAZ continua guiando, com voz e alertas.</p>
          <button className="btn" onClick={onDownload}>⬇️ Baixar mapa da rota (≈ {estimateMB(tileCount)} MB)</button>
          {st.status === 'error' ? <p className="note error">{st.error}</p> : null}
        </>
      )}
    </div>
  );
}

/** O que merece atenção no caminho, num lugar só (detalhes na aba Segurança). */
function Attention({ ctx }) {
  const { wxWarnings = [], safety, noSignal = [], ins, setTab, cities = [] } = ctx;
  const cityNear = (along) => {
    let best = null;
    for (const c of cities) { const d = Math.abs(c.along - along); if (d < 30000 && (!best || d < best.d)) best = { d, c }; }
    return best ? `${best.c.nome}-${best.c.uf}` : `km ${Math.round(along / 1000)}`;
  };
  const items = [];
  for (const w of wxWarnings.slice(0, 2)) {
    items.push({ k: 'wx' + w.from, cls: w.severity >= 2 ? 'bad' : 'warn', icon: w.icon, text: <><b>{w.text}</b> perto de {cityNear(w.from)} · ~{fmtClock(w.time)}</> });
  }
  const hs = safety?.hotspots || [];
  if (hs.length) items.push({ k: 'hs', cls: 'bad', icon: '⚠️', text: <><b>{hs.length} {hs.length > 1 ? 'trechos perigosos' : 'trecho perigoso'}</b> (acidentes da PRF) · aviso por voz antes</> });
  const cams = (ins?.cameras || ins?.features?.cameras)?.length;
  if (cams) items.push({ k: 'cam', cls: '', icon: <RadarIcon size={20} />, text: <><b>{cams} {cams > 1 ? 'radares' : 'radar'}</b> no caminho</> });
  if (noSignal.length) items.push({ k: 'ns', cls: '', icon: '📵', text: <><b>{noSignal.length} {noSignal.length > 1 ? 'trechos' : 'trecho'} sem sinal</b> · baixe o mapa da rota abaixo</> });
  for (const f of ctx.route?.ferries || []) {
    items.push({ k: f.id, cls: 'warn', icon: '⛴️', text: <><b>Balsa{f.name ? `: ${f.name}` : ''}</b> · travessia ~{Math.max(5, Math.round(f.duration / 60))} min, fora a espera</> });
  }
  const segs = ins?.features?.roadSegs || [];
  const dirt = segs.filter((x) => x.kind === 'terra').reduce((a, x) => a + x.length, 0) || (!ins?.features ? ctx.route?.unpavedDist || 0 : 0);
  const rough = segs.filter((x) => x.kind === 'ruim').reduce((a, x) => a + x.length, 0);
  if (dirt >= 500) items.push({ k: 'dirt', cls: 'warn', icon: '🟫', text: <><b>{Math.max(1, Math.round(dirt / 1000))} km de estrada de terra</b>{segs.length ? ` · ${segs.filter((x) => x.kind === 'terra').length} ${segs.filter((x) => x.kind === 'terra').length > 1 ? 'trechos' : 'trecho'}` : ''}</> });
  if (rough >= 500) items.push({ k: 'rd', cls: 'warn', icon: '🪨', text: <><b>{Math.max(1, Math.round(rough / 1000))} km de pavimento ruim</b></> });
  if (!items.length) return null;
  return (
    <div className="attn">
      <span className="cp-lbl">Atenção no caminho</span>
      {items.map((x) => (
        <button key={x.k} className={'attn-row ' + x.cls} onClick={() => setTab(x.k === 'ns' ? 'viagem' : 'seguranca')}>
          <span className="attn-ico">{x.icon}</span><span>{x.text}</span>
        </button>
      ))}
    </div>
  );
}

export default function Viagem({ ctx }) {
  const { itinerary: it, prefs, setPrefs, departAt, setDepartAt, kind, originName, destName, tolls, onFocus } = ctx;
  const [showPrefs, setShowPrefs] = useState(false);
  if (!it) return <div className="tab-body"><p className="muted">Montando o roteiro…</p></div>;
  const truck = kind === 'caminhao';
  const days = Math.round((new Date(it.arrival).setHours(0, 0, 0, 0) - new Date(it.depart).setHours(0, 0, 0, 0)) / 86400e3);
  const c = it.costs;
  return (
    <div className="tab-body copilot">
      <div className="cp-hero">
        <div className="cp-arrive">
          <small>Chegada prevista, já com as paradas</small>
          <b>{fmtDayClock(it.arrival, it.depart)}</b>
          {days > 0 ? <span className="chip mini">+{days} {days > 1 ? 'dias' : 'dia'}</span> : null}
        </div>
        <div className="cp-split">
          <span><i className="dot drive" />{fmtDuration(it.driving)} dirigindo</span>
          <span><i className="dot stop" />{fmtDuration(it.stopped)} parado</span>
          {it.nights ? <span>🛏️ {it.nights} {it.nights > 1 ? 'noites' : 'noite'}</span> : null}
        </div>
      </div>

      <DepartPicker departAt={departAt} setDepartAt={setDepartAt} />

      {ctx.onTripQuestions ? (
        <button className="cp-choices" onClick={ctx.onTripQuestions}>
          <span className="cp-lbl">Pernoite e refeições</span>
          <span className="cp-choices-txt">{tripChoices(prefs, kind, it.nights)}</span>
          <span className="cp-choices-edit">Mudar</span>
        </button>
      ) : null}

      <Attention ctx={ctx} />

      {it.law ? <div className="note law">⚖️ <b>{it.law.name}:</b> no máximo 5h30 dirigindo sem parar, 30 min de descanso a cada 6 h e 11 h de descanso por dia (8 h seguidas). O roteiro já respeita isso.</div> : null}
      {it.warnings.map((w) => <div key={w} className="note warn">{w}</div>)}

      <ol className="timeline">
        <li className="tl point start">
          <time>{fmtClock(it.depart)}</time><span className="tl-ico">🟢</span>
          <div><b>Saída</b><small>{originName}</small></div>
        </li>
        {it.stops.map((s) => (
          <Fragment key={s.id}>
            <li className="tl leg"><span>{fmtDuration(s.legDrive)} · {fmtDist(s.legDist)}</span></li>
            <li className={'tl point ' + s.types[0]} onClick={() => s.coord && onFocus(s.coord, 13)}>
              <time>{fmtDayClock(s.arrive, it.depart)}<small>{s.types.includes('sleep') ? `até ${fmtDayClock(s.depart, s.arrive)}` : fmtDuration(s.dur)}</small></time>
              <span className="tl-ico">{s.types.map((t) => STOP_TYPES[t].icon).join('')}</span>
              <div>
                <b>{stopTitle(s, truck)}</b>
                <small>{s.place?.name || 'na estrada'}{KIND_PT[s.place?.kind] ? ` · ${KIND_PT[s.place.kind]}` : ''}</small>
                {s.fuel ? <small className="tl-fuel">⛽ {fmtLiters(s.fuel.liters)}{s.fuel.cost ? ` · ${fmtBRL(s.fuel.cost)}` : ''}{s.fuel.price ? ` (${fmtPrice(s.fuel.price)}/L)` : ''}{s.fuel.synthetic ? ' · posto a definir' : ''}</small> : null}
                {s.law ? <small className="tl-law">⚖️ {s.law}</small> : null}
              </div>
            </li>
          </Fragment>
        ))}
        <li className="tl leg"><span>{fmtDuration(it.lastLeg.drive)} · {fmtDist(it.lastLeg.dist)}</span></li>
        <li className="tl point end">
          <time>{fmtDayClock(it.arrival, it.depart)}</time><span className="tl-ico">🏁</span>
          <div><b>Chegada</b><small>{destName}</small></div>
        </li>
      </ol>

      <div className="cp-card costs">
        <h4>💰 Quanto vai custar</h4>
        <div className="cost-row"><span>⛽ Combustível</span><b>{fmtBRL(c.fuel)}</b></div>
        <div className="cost-row"><span>🛣️ Pedágios <small>{tolls.count ? `${tolls.count} ${tolls.count > 1 ? 'praças' : 'praça'}${tolls.mult !== 1 ? ` × ${String(tolls.mult).replace('.', ',')} (${truck ? 'eixos' : 'moto'})` : ''} · estimado` : 'nenhuma praça encontrada'}</small></span><b>{fmtBRL(c.tolls)}</b></div>
        {prefs.meals ? <div className="cost-row"><span>🍽️ Refeições <small>{it.meals} × {prefs.passengers} {prefs.passengers > 1 ? 'pessoas' : 'pessoa'}</small></span><b>{fmtBRL(c.meals)}</b></div> : null}
        {it.nights ? <div className="cost-row"><span>🛏️ Hospedagem <small>{it.nights} {it.nights > 1 ? 'noites' : 'noite'}{truck && prefs.cabSleep ? ' · na cabine' : ''}</small></span><b>{fmtBRL(c.hotel)}</b></div> : null}
        <div className="cost-row total"><span>Total da viagem</span><b>{fmtBRL(c.total)}</b></div>
        {prefs.passengers > 1 ? <div className="cost-row per"><span>Por pessoa ({prefs.passengers})</span><b>{fmtBRL(c.perPerson)}</b></div> : null}
        {truck ? <div className="cost-row per"><span>Custo por km (diesel + pedágio)</span><b>{fmtPrice((c.fuel + c.tolls) / Math.max(1, ctx.route.distance / 1000))}</b></div> : null}
      </div>

      <button className="btn ghost" onClick={() => setShowPrefs((v) => !v)}>⚙️ {showPrefs ? 'Fechar ajustes' : 'Ajustar paradas, pessoas e custos'}</button>
      {showPrefs ? <Prefs prefs={prefs} setPrefs={setPrefs} kind={kind} /> : null}

      <OfflineCard offline={ctx.offline} noSignal={ctx.noSignal} onDownload={ctx.onDownload} onCancel={ctx.onCancelDownload} tileCount={ctx.tileCount} />
      <p className="source">Horários estimados: tempo do roteador {truck ? 'com velocidade de caminhão ' : ''}+ paradas médias (abastecer {prefs.fuelMin} min, pausa {truck ? 30 : prefs.restMin} min, refeição {prefs.mealMin} min). Pedágio estimado pela tarifa média por praça. Toque em uma parada para ver no mapa.</p>
    </div>
  );
}
