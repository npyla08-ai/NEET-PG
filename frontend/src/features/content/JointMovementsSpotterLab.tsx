import { useEffect, useState, type CSSProperties } from 'react';
import type { SpotterSet } from './contentLibrary';
import { LessonSpotterLab } from './LessonSpotterLab';
import { assetUrl } from '../../lib/assets';
import spotterStationsData from './jointMovementsSpotters.json';
import compoundSpottersData from './specialCompoundSpotters.json';

type SpotterTarget = {
  pin: string;
  x: number;
  y: number;
  ask: string;
  options: string[];
  correct: number;
  detail: string;
};

type SpotterStation = {
  id: string;
  title: string;
  subtitle: string;
  objective: string;
  caution: string;
  imageFile: string;
  targets: SpotterTarget[];
};

type SpotterGroupKey = 'angular' | 'compound';

const ANGULAR_STATIONS = spotterStationsData as SpotterStation[];
const COMPOUND_STATIONS = compoundSpottersData as SpotterStation[];
const ALL_STATIONS_BY_GROUP: Record<SpotterGroupKey, { label: string; mediaDir: string; stations: SpotterStation[] }> = {
  angular: {
    label: 'Angular & Rotational Movements',
    mediaDir: 'media/joint_movements',
    stations: ANGULAR_STATIONS,
  },
  compound: {
    label: 'Special Compound Movements: Forearm, Foot, Jaw & Scapula',
    mediaDir: 'media/special_compound',
    stations: COMPOUND_STATIONS,
  },
};

const ANGULAR_PIN_COUNT = ANGULAR_STATIONS.reduce((sum, st) => sum + st.targets.length, 0);
const COMPOUND_PIN_COUNT = COMPOUND_STATIONS.reduce((sum, st) => sum + st.targets.length, 0);

export const U02_TOTAL_SPOTTERS_COUNT = ANGULAR_PIN_COUNT + COMPOUND_PIN_COUNT + 4;

const STORAGE_KEY = 'pg_u02_visual_spotters_v1';

type SavedAnswer = {
  chosen: number;
  correct: boolean;
};

type SavedProgressMap = Record<string, SavedAnswer>;

function loadSavedAnswers(): SavedProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as SavedProgressMap)
      : {};
  } catch {
    return {};
  }
}

function answerKey(group: SpotterGroupKey, stationId: string, pin: string): string {
  return `${group}:${stationId}:${pin}`;
}

interface JointMovementsSpotterLabProps {
  unitId: string;
  unitTitle: string;
  sessionId?: string;
  spotterSet: SpotterSet;
}

/**
 * OSPE visual spotter lab for Angular & Rotational + Special Compound Movements (ANAT-S01-C01-U02).
 */
export function JointMovementsSpotterLab({
  unitId,
  unitTitle,
  sessionId,
  spotterSet,
}: JointMovementsSpotterLabProps) {
  const initialGroup: SpotterGroupKey = sessionId === 'ANAT-S01-C01-U02-s2' ? 'compound' : 'angular';
  const [viewMode, setViewMode] = useState<SpotterGroupKey | 'overview'>(initialGroup);
  const [stationIndex, setStationIndex] = useState<number>(0);
  const [focusIndex, setFocusIndex] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [saved, setSaved] = useState<SavedProgressMap>(() => loadSavedAnswers());

  useEffect(() => {
    if (sessionId === 'ANAT-S01-C01-U02-s2') {
      setViewMode('compound');
      setStationIndex(0);
      setFocusIndex(0);
      setScale(1);
    } else if (sessionId === 'ANAT-S01-C01-U02-s1') {
      setViewMode('angular');
      setStationIndex(0);
      setFocusIndex(0);
      setScale(1);
    }
  }, [sessionId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage write failures in private browsing mode.
    }
  }, [saved]);

  const activeGroup: SpotterGroupKey = viewMode === 'compound' ? 'compound' : 'angular';
  const groupConfig = ALL_STATIONS_BY_GROUP[activeGroup];
  const groupStations = groupConfig.stations;
  const groupTotalPins = activeGroup === 'compound' ? COMPOUND_PIN_COUNT : ANGULAR_PIN_COUNT;

  const station = groupStations[stationIndex] ?? groupStations[0];
  const target = station.targets[focusIndex] ?? station.targets[0];
  const currentKey = answerKey(activeGroup, station.id, target.pin);
  const currentAnswer = saved[currentKey];

  const answeredCount = groupStations.reduce(
    (sum, st) => sum + st.targets.filter((t) => Boolean(saved[answerKey(activeGroup, st.id, t.pin)])).length,
    0,
  );
  const correctCount = groupStations.reduce(
    (sum, st) => sum + st.targets.filter((t) => saved[answerKey(activeGroup, st.id, t.pin)]?.correct).length,
    0,
  );

  function switchGroup(nextGroup: SpotterGroupKey | 'overview') {
    setViewMode(nextGroup);
    setStationIndex(0);
    setFocusIndex(0);
    setScale(1);
  }

  function selectStation(idx: number) {
    const nextIdx = Math.max(0, Math.min(groupStations.length - 1, idx));
    setStationIndex(nextIdx);
    setFocusIndex(0);
    setScale(1);
  }

  function handleAnswer(optionIdx: number) {
    if (currentAnswer) return;
    setSaved((prev) => ({
      ...prev,
      [currentKey]: {
        chosen: optionIdx,
        correct: optionIdx === target.correct,
      },
    }));
  }

  function handleNextPin() {
    if (focusIndex < station.targets.length - 1) {
      setFocusIndex((i) => i + 1);
    } else {
      selectStation((stationIndex + 1) % groupStations.length);
    }
  }

  function handleReset() {
    setSaved({});
  }

  function adjustZoom(delta: number) {
    setScale((prev) => Math.max(1, Math.min(2.2, Math.round((prev + delta) * 10) / 10)));
  }

  const focusOrigin = `${target.x}% ${target.y}%`;

  return (
    <div className="embedded-spotter-lab u01-atlas-spotter-lab">
      <div className="embedded-spotter-header">
        <div>
          <span className="eyebrow">{unitId} · VISUAL SPOTTER LAB</span>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px' }}>
            {unitTitle} — {viewMode === 'overview' ? 'OSPE Overview Plate' : groupConfig.label}
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            {viewMode === 'overview'
              ? 'Overview biomechanics & alignment pin atlas.'
              : `${groupStations.length} illustrated stations · ${groupTotalPins} pinpoint anatomical questions.`}
          </p>
        </div>

        {viewMode !== 'overview' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              className="u01-progress-chip"
              style={{
                fontSize: '12px',
                fontWeight: 750,
                padding: '5px 11px',
                borderRadius: '20px',
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {answeredCount} / {groupTotalPins} answered ({correctCount} correct)
            </span>
            <button
              type="button"
              className="learning-control"
              onClick={() => setScale(1)}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              Fit image
            </button>
            <button
              type="button"
              className="learning-control"
              onClick={handleReset}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              Reset answers
            </button>
          </div>
        )}
      </div>

      {/* Topic group switcher */}
      <div className="u01-topic-bar" role="tablist" aria-label="Movement spotter topics">
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'angular'}
          className={`learning-control ${viewMode === 'angular' ? 'primary-action' : ''}`}
          onClick={() => switchGroup('angular')}
        >
          1 · Angular &amp; Rotational ({ANGULAR_PIN_COUNT})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'compound'}
          className={`learning-control ${viewMode === 'compound' ? 'primary-action' : ''}`}
          onClick={() => switchGroup('compound')}
        >
          2 · Special Compound: Forearm, Foot, Jaw &amp; Scapula ({COMPOUND_PIN_COUNT})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'overview'}
          className={`learning-control ${viewMode === 'overview' ? 'primary-action' : ''}`}
          onClick={() => switchGroup('overview')}
        >
          OSPE Overview Plate (A–D)
        </button>
      </div>

      {/* Station switcher bar */}
      {viewMode !== 'overview' && (
        <div className="u01-topic-bar" style={{ borderTop: 0, paddingTop: 0 }} role="tablist" aria-label="Spotter stations">
          {groupStations.map((st, idx) => {
            const doneInStation = st.targets.filter((t) => Boolean(saved[answerKey(activeGroup, st.id, t.pin)])).length;
            const active = stationIndex === idx;
            return (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`learning-control ${active ? 'primary-action' : ''}`}
                onClick={() => selectStation(idx)}
              >
                {String(idx + 1).padStart(2, '0')} · {st.title} ({doneInStation}/{st.targets.length})
              </button>
            );
          })}
        </div>
      )}

      {viewMode === 'overview' ? (
        <LessonSpotterLab unitId={unitId} unitTitle={unitTitle} spotterSet={spotterSet} />
      ) : (
        <div className="embedded-spotter-grid">
          <section className="embedded-spotter-stage" aria-label="Illustrated spotter station stage">
            <div className="embedded-spotter-stage-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#34d399',
                    boxShadow: '0 0 8px #34d399',
                    display: 'inline-block',
                  }}
                />
                <span style={{ color: '#e2e8f0', fontSize: '12px', fontWeight: 700 }}>
                  Station {stationIndex + 1} of {groupStations.length} · {station.title}
                </span>
              </div>
              <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>{station.subtitle}</span>
            </div>

            <div className="u01-atlas-viewport">
              <div
                className="u01-atlas-canvas"
                style={
                  {
                    transformOrigin: scale <= 1 ? '50% 50%' : focusOrigin,
                    transform: `scale(${scale})`,
                    '--spotter-scale': scale,
                  } as CSSProperties & { '--spotter-scale': number }
                }
              >
                <img
                  src={assetUrl(`${groupConfig.mediaDir}/${station.imageFile}`)}
                  alt={`Anatomical spotter visual for ${station.title}`}
                  draggable={false}
                  style={{ objectFit: 'contain' }}
                />

                <div className="u01-pin-layer">
                  {station.targets.map((t, idx) => {
                    const isSelected = idx === focusIndex;
                    const isDone = Boolean(saved[answerKey(activeGroup, station.id, t.pin)]);
                    return (
                      <button
                        key={t.pin}
                        type="button"
                        aria-label={`Identify structure at pin ${t.pin}`}
                        aria-pressed={isSelected}
                        className={`spotter-pin-dot ${isDone ? 'visited' : ''} ${isSelected ? 'selected' : ''}`}
                        style={{ left: `${t.x}%`, top: `${t.y}%` }}
                        onClick={() => setFocusIndex(idx)}
                      >
                        {t.pin}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="embedded-spotter-stage-bar">
              <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>
                Pins stay fixed as compact pinpoints so marked anatomy remains visible.
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  aria-label="Zoom out"
                  className="u01-zoom-btn"
                  onClick={() => adjustZoom(-0.2)}
                >
                  −
                </button>
                <strong style={{ color: '#e2e8f0', fontSize: '12px', minWidth: '46px', textAlign: 'center' }}>
                  {Math.round(scale * 100)}%
                </strong>
                <button
                  type="button"
                  aria-label="Zoom in"
                  className="u01-zoom-btn"
                  onClick={() => adjustZoom(0.2)}
                >
                  +
                </button>
              </div>
            </div>
          </section>

          <aside className="embedded-spotter-detail" aria-label="Visual identification question and station guide">
            <div className="spotter-pin-pills" role="group" aria-label="Station pins">
              {station.targets.map((t, idx) => {
                const isSelected = idx === focusIndex;
                const isSeen = Boolean(saved[answerKey(activeGroup, station.id, t.pin)]);
                return (
                  <button
                    key={t.pin}
                    type="button"
                    aria-label={`Select pin ${t.pin}`}
                    className={`spotter-pin-pill ${isSelected ? 'selected' : ''} ${isSeen ? 'seen' : ''}`}
                    onClick={() => setFocusIndex(idx)}
                  >
                    {t.pin}
                  </button>
                );
              })}
            </div>

            <span className="eyebrow">VISUAL IDENTIFICATION · PIN {target.pin}</span>
            <h3 style={{ margin: '6px 0 12px', fontSize: '16.5px', lineHeight: 1.4 }}>{target.ask}</h3>

            <div className="sp-quiz-choices" style={{ flexDirection: 'column', display: 'grid', gap: '8px' }}>
              {target.options.map((opt, idx) => {
                const answered = Boolean(currentAnswer);
                const isCorrectOpt = answered && idx === target.correct;
                const isWrongPick = answered && !currentAnswer?.correct && idx === currentAnswer?.chosen;
                const cls = isCorrectOpt ? 'correct' : isWrongPick ? 'wrong' : '';
                return (
                  <button
                    key={opt}
                    type="button"
                    className={cls}
                    disabled={answered}
                    style={{ textAlign: 'left', padding: '10px 12px' }}
                    onClick={() => handleAnswer(idx)}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </button>
                );
              })}
            </div>

            {currentAnswer && (
              <div className="u01-answer-box" aria-live="polite">
                <strong>{currentAnswer.correct ? 'Correct.' : 'Review answer.'}</strong>{' '}
                <span>{target.options[target.correct]}.</span>
                <p>{target.detail}</p>
              </div>
            )}

            <div className="u01-concept-note">
              <strong>Station guide:</strong>
              <p>{station.objective}</p>
              <p style={{ marginTop: '6px' }}>
                <strong>Review note:</strong> {station.caution}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '14px' }}>
              <button
                type="button"
                className="learning-control"
                style={{ flex: 1, fontSize: '12px' }}
                onClick={() => selectStation((stationIndex - 1 + groupStations.length) % groupStations.length)}
              >
                ← Prev station
              </button>
              <button
                type="button"
                className="learning-control primary-action"
                style={{ flex: 1, fontSize: '12px' }}
                onClick={handleNextPin}
              >
                {focusIndex === station.targets.length - 1 ? 'Next station →' : 'Next pin →'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
