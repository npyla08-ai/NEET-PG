import { useEffect, useState, type CSSProperties } from 'react';
import { assetUrl } from '../../lib/assets';
import stationsData from './radiographyCTSpotters.json';

export const RADIOGRAPHY_CT_UNIT = 'ANAT-S01-C07-U01';
export const RADIOGRAPHY_CT_SESSION = RADIOGRAPHY_CT_UNIT + '-s1';
export const RADIOGRAPHY_CT_MEDIA = 'media/radiography_ct/';
export const radiographyStations = stationsData;
export type RadiographyStation = typeof stationsData[number];
export type RadiographyTarget = RadiographyStation['targets'][number];
export const RADIOGRAPHY_CT_PIN_COUNT = radiographyStations.reduce((count, station) => count + station.targets.length, 0);
const validAnswers = new Map(radiographyStations.flatMap(station =>
  station.targets.map(target => [station.id + ':' + target.pin, target.options.length] as const)));

function readAnswers(key: string): Record<string, number> {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}');
    return Object.fromEntries(Object.entries(stored).filter(([id, value]) =>
      validAnswers.has(id) && typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < validAnswers.get(id)!
    )) as Record<string, number>;
  } catch { return {}; }
}

export function RadiographyCTSpotterLab({ userId }: { userId: string }) {
  const storageKey = 'pg_radiography_ct_visual_spotters_v1:' + userId;
  const [stationIndex, setStationIndex] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const [scale, setScale] = useState(1);
  const [answers, setAnswers] = useState(() => readAnswers(storageKey));
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(answers)); } catch { /* Storage is optional. */ }
  }, [answers, storageKey]);
  const station = radiographyStations[stationIndex];
  const target = station.targets[focusIndex];
  const key = station.id + ':' + target.pin;
  const chosen = answers[key];
  const correctCount = radiographyStations.reduce((count, s) =>
    count + s.targets.filter(t => answers[s.id + ':' + t.pin] === t.correct).length, 0);
  function selectStation(index: number) {
    setStationIndex(index);
    setFocusIndex(0);
    setScale(1);
  }
  function adjustZoom(delta: number) {
    setScale(previous => Math.max(.8, Math.min(2.6, Number((previous + delta).toFixed(1)))));
  }

  return (
    <section className="embedded-spotter-lab u01-atlas-spotter-lab radiography-ct-spotters" aria-label="Radiography and CT visual spotters">
      <header className="embedded-spotter-header">
        <div>
          <span className="eyebrow">Session 1 · Visual spotter lab</span>
          <h3>Conventional radiographs and CT</h3>
          <p className="muted">8 illustrated stations · {RADIOGRAPHY_CT_PIN_COUNT} pinpoint questions.</p>
        </div>
        <div>
          <span role="status">{Object.keys(answers).length}/{RADIOGRAPHY_CT_PIN_COUNT} answered · {correctCount} correct</span>
          <button className="learning-control" type="button" onClick={() => { setAnswers({}); selectStation(0); }} disabled={!Object.keys(answers).length}>Reset answers</button>
        </div>
      </header>
      <nav className="u01-topic-bar" role="tablist" aria-label="Radiography spotter stations">
        {radiographyStations.map((item, index) => (
          <button type="button" role="tab" aria-selected={stationIndex === index} key={item.id}
            className={'learning-control' + (stationIndex === index ? ' primary-action' : '')}
            onClick={() => selectStation(index)}>{index + 1} · {item.title}</button>
        ))}
      </nav>
      <div className="embedded-spotter-grid">
        <section className="embedded-spotter-stage" aria-label="Illustrated spotter station">
          <div className="embedded-spotter-stage-bar">
            <b>Station {stationIndex + 1} / {radiographyStations.length}</b><span>{station.subtitle}</span>
          </div>
          <div className="u01-atlas-viewport">
            <div className="u01-atlas-canvas" style={{
              transform: `scale(${scale})`,
              transformOrigin: scale <= 1 ? '50% 50%' : `${target.x}% ${target.y}%`,
              '--spotter-scale': scale,
            } as CSSProperties}>
              <img src={assetUrl(RADIOGRAPHY_CT_MEDIA + station.imageFile)} alt={station.subtitle}
                draggable={false} style={{ objectFit: 'contain' }} />
              <div className="u01-pin-layer">
                {station.targets.map((t, index) => (
                  <button key={t.pin} type="button" aria-label={`Identify structure at pin ${t.pin}`} aria-pressed={index === focusIndex}
                    className={`spotter-pin-dot ${index === focusIndex ? 'selected' : ''} ${answers[station.id + ':' + t.pin] !== undefined ? 'visited' : ''}`}
                    style={{ left: t.x + '%', top: t.y + '%' }} onClick={() => setFocusIndex(index)}>{t.pin}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="embedded-spotter-stage-bar" aria-label="Image magnification">
            <button className="u01-zoom-btn" type="button" aria-label="Zoom out" disabled={scale <= .8} onClick={() => adjustZoom(-.2)}>−</button>
            <strong>{Math.round(scale * 100)}%</strong>
            <button className="u01-zoom-btn" type="button" aria-label="Zoom in" disabled={scale >= 2.6} onClick={() => adjustZoom(.2)}>+</button>
            <button className="u01-subview-btn" type="button" onClick={() => setScale(1)} disabled={scale === 1}>Fit image</button>
          </div>
        </section>
        <aside className="embedded-spotter-detail" aria-label="Visual identification question">
          <div className="spotter-pin-pills" role="group" aria-label="Station pins">
            {station.targets.map((t, index) => (
              <button type="button" key={t.pin} aria-pressed={focusIndex === index}
                className={`spotter-pin-pill ${focusIndex === index ? 'selected' : ''} ${answers[station.id + ':' + t.pin] !== undefined ? 'seen' : ''}`}
                onClick={() => setFocusIndex(index)}>{t.pin}</button>
            ))}
          </div>
          <span className="eyebrow">Visual identification · Pin {target.pin}</span>
          <h3>{target.ask}</h3>
          <div className="sp-quiz-choices" style={{ display: 'grid', gap: '8px' }}>
            {target.options.map((option, index) => (
              <button type="button" key={option} disabled={chosen !== undefined}
                className={chosen === undefined ? '' : index === target.correct ? 'correct' : index === chosen ? 'wrong' : ''}
                onClick={() => setAnswers(previous => ({ ...previous, [key]: index }))}>{String.fromCharCode(65 + index)}. {option}</button>
            ))}
          </div>
          {chosen !== undefined && <div className="u01-answer-box" aria-live="polite">
            <strong>{chosen === target.correct ? 'Correct. ' : 'Review answer. '}{target.options[target.correct]}</strong>
            <p>{target.detail}</p>
          </div>}
          <div className="u01-concept-note">
            <strong>Station guide</strong><p>{station.objective}</p>
            <strong>Review note</strong><p>{station.caution}</p>
          </div>
          <div className="diaphragm-actions" aria-label="Pin navigation">
            <button type="button" className="learning-control" disabled={focusIndex === 0} onClick={() => setFocusIndex(i => i - 1)}>Previous pin</button>
            <button type="button" className="learning-control" disabled={focusIndex === station.targets.length - 1} onClick={() => setFocusIndex(i => i + 1)}>Next pin</button>
          </div>
          <div className="diaphragm-actions" aria-label="Station navigation">
            <button type="button" className="learning-control" disabled={stationIndex === 0} onClick={() => selectStation(stationIndex - 1)}>Previous station</button>
            <button type="button" className="learning-control" disabled={stationIndex === radiographyStations.length - 1} onClick={() => selectStation(stationIndex + 1)}>Next station</button>
          </div>
        </aside>
      </div>
    </section>
  );
}
