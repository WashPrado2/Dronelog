import { useMemo, useState } from 'react';
import { fmtClock, fmtDayClock, fmtDuration } from '../lib/format.js';

// Antes de montar o roteiro, pergunta à pessoa como ela quer viajar:
// dormir no caminho ou ir direto, e o melhor horário para o almoço e a janta.

const LUNCH = [[11, '11h'], [12, '12h'], [13, '13h'], [14, '14h'], [null, 'Não parar']];
const DINNER = [[18, '18h'], [19, '19h'], [20, '20h'], [21, '21h'], [null, 'Não parar']];

function Seg({ value, options, set, label }) {
  return (
    <div className="seg wide tq-seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={String(v)} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => set(v)}>{l}</button>)}
    </div>
  );
}

const startValue = (p, key, def) => (p.meals === false ? null : p[key] === undefined ? def : p[key]);

/**
 * ask     { sleep, lunch, dinner }: quais perguntas fazem sentido nesta viagem
 * preview (override) => roteiro calculado com as respostas (para mostrar a chegada de cada opção)
 */
export default function TripQuestions({ destName, prefs, kind, ask, preview, onSave, onClose }) {
  const pro = kind === 'caminhao' || kind === 'onibus';
  const [sleep, setSleep] = useState(prefs.sleep !== false);
  const [sleepAt, setSleepAt] = useState(prefs.sleepAt ?? 22);
  const [wakeAt, setWakeAt] = useState(prefs.wakeAt ?? 5);
  const [lunchAt, setLunchAt] = useState(startValue(prefs, 'lunchAt', 12));
  const [dinnerAt, setDinnerAt] = useState(startValue(prefs, 'dinnerAt', 19));
  const meals = lunchAt != null || dinnerAt != null;
  const base = { meals, lunchAt, dinnerAt, sleepAt, wakeAt };
  const withSleep = useMemo(() => (ask.sleep ? preview({ ...base, sleep: true }) : null), [ask.sleep, meals, lunchAt, dinnerAt, sleepAt, wakeAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const direct = useMemo(() => (ask.sleep ? preview({ ...base, sleep: false }) : null), [ask.sleep, meals, lunchAt, dinnerAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const night = withSleep?.stops.find((s) => s.types.includes('sleep'));
  const save = () => {
    const patch = { meals };
    if (ask.lunch || lunchAt !== prefs.lunchAt) patch.lunchAt = lunchAt;
    if (ask.dinner || dinnerAt !== prefs.dinnerAt) patch.dinnerAt = dinnerAt;
    if (ask.sleep) Object.assign(patch, { sleep, sleepAt, wakeAt });
    onSave(patch);
  };
  return (
    <div className="sheet-modal" onClick={onClose}>
      <div className="modal-card tall trip-q" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Como você quer fazer a viagem">
        <div className="row between"><h3>Como vai ser a viagem?</h3><button className="x" onClick={onClose} aria-label="Fechar">✕</button></div>
        <p className="muted small">Até {destName}{direct ? ` · ${fmtDuration(direct.driving)} dirigindo` : ''}. Responda e eu monto as paradas do jeito que você prefere.</p>

        {ask.sleep ? (
          <section className="tq-sec">
            <h4>🛏️ Vai dormir no caminho ou ir direto?</h4>
            <div className="tq-opts">
              <button className={'tq-opt' + (sleep ? ' on' : '')} aria-pressed={sleep} onClick={() => setSleep(true)}>
                <b>🛏️ Dormir no caminho</b>
                <small>
                  {night ? <>Para por volta das {fmtClock(night.arrive)}{night.place?.name ? ` · ${night.place.name}` : ''}<br /></> : null}
                  {withSleep ? <>Chega {fmtDayClock(withSleep.arrival, withSleep.depart)}</> : null}
                </small>
              </button>
              <button className={'tq-opt' + (!sleep ? ' on' : '')} aria-pressed={!sleep} onClick={() => setSleep(false)}>
                <b>🚗 Ir direto</b>
                <small>Sem pernoite, só as pausas{direct ? <><br />Chega {fmtDayClock(direct.arrival, direct.depart)}</> : null}</small>
              </button>
            </div>
            {sleep ? (
              <div className="tq-row">
                <span>Parar para dormir por volta das</span>
                <Seg label="Horário de parar para dormir" value={sleepAt} options={[[20, '20h'], [21, '21h'], [22, '22h'], [23, '23h']]} set={setSleepAt} />
                <span>e seguir viagem às</span>
                <Seg label="Horário de seguir viagem" value={wakeAt} options={[[4, '4h'], [5, '5h'], [6, '6h'], [7, '7h']]} set={setWakeAt} />
              </div>
            ) : direct && direct.driving > 12 * 3600 ? (
              <p className="note warn">São mais de 12 horas ao volante. O cansaço é uma das maiores causas de acidentes: o app vai lembrar você das pausas.</p>
            ) : null}
          </section>
        ) : pro ? <p className="muted small">⚖️ O descanso obrigatório da lei já entra no roteiro.</p> : null}

        {ask.lunch || ask.dinner ? (
          <section className="tq-sec">
            <h4>🍽️ Qual o melhor horário para as refeições?</h4>
            {ask.lunch ? <div className="tq-row"><span>Almoço</span><Seg label="Horário do almoço" value={lunchAt} options={LUNCH} set={setLunchAt} /></div> : null}
            {ask.dinner ? <div className="tq-row"><span>Janta</span><Seg label="Horário da janta" value={dinnerAt} options={DINNER} set={setDinnerAt} /></div> : null}
            <p className="muted small">Eu procuro um restaurante ou posto com comida perto desse horário.</p>
          </section>
        ) : null}

        <button className="btn primary full" onClick={save}>Montar roteiro</button>
        <button className="btn ghost full" onClick={onClose}>Agora não</button>
        <p className="muted small center">Dá para mudar depois na aba Viagem, em “Pernoite e refeições”.</p>
      </div>
    </div>
  );
}
