import { useEffect, useState, type CSSProperties } from 'react';
import type { SpotterSet } from './contentLibrary';
import { LessonSpotterLab } from './LessonSpotterLab';
import { assetUrl } from '../../lib/assets';
import spotterStationsData from './jointMovementsSpotters.json';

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

const STATIONS = spotterStationsData as SpotterStation[];
const ATLAS_PIN_COUNT = STATIONS.reduce((sum, st) => sum + st.targets.length, 0);

export const U02_TOTAL_SPOTTERS_COUNT = ATLAS_PIN_COUNT + 4;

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

function answerKey(stationId: string, pin: string): string {
  return `${stationId}:${pin}`;
}

interface JointMovementsSpotterLabProps {
  unitId: string;
  unitTitle: string;
  spotterSet: SpotterSet;
}

/**
 * OSPE visual spotter lab for Angular & Rotational Movements at Synovial Joints (ANAT-S01-C01-U02).
 */
export function JointMovementsSpotterLab({
  unitId,
  unitTitle,
  spotterSet,
}: JointMovementsSpotterLabProps) {
  const [viewMode, setViewMode] = useState<'atlas' | 'overview'>('atlas');
  const [stationIndex, setStationIndex] = useState<number>(0);
  const [focusIndex, setFocusIndex] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [saved, setSaved] = useState<SavedProgressMap>(() => loadSavedAnswers());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage write failures in private browsing mode.
    }
  }, [saved]);

  const station = STATIONS[stationIndex];
  const target = station.targets[focusIndex] ?? station.targets[0];
  const currentKey = answerKey(station.id, target.pin);
  const currentAnswer = saved[currentKey];

  const answeredCount = STATIONS.reduce(
    (sum, st) => sum + st.targets.filter((t) => Boolean(saved[answerKey(st.id, t.pin)])).length,
    0,
  );
  const correctCount = STATIONS.reduce(
    (sum, st) => sum + st.targets.filter((t) => saved[answerKey(st.id, t.pin)]?.correct).length,
    0,
  );

  function selectStation(idx: number) {
    const nextIdx = Math.max(0, Math.min(STATIONS.length - 1, idx));
    setViewMode('atlas');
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
      selectStation((stationIndex + 1) % STATIONS.length);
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
            {unitTitle} — Angular &amp; Rotational Movements Spotters
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            6 illustrated stations · {ATLAS_PIN_COUNT} pinpoint anatomical questions (plus OSPE overview plate).
          </p>
        </div>

        {viewMode === 'atlas' && (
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
              {answeredCount} / {ATLAS_PIN_COUNT} answered ({correctCount} correct)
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

      {/* Station switcher bar */}
      <div className="u01-topic-bar" role="tablist" aria-label="Spotter stations">
        {STATIONS.map((st, idx) => {
          const doneInStation = st.targets.filter((t) => Boolean(saved[answerKey(st.id, t.pin)])).length;
          const active = viewMode === 'atlas' && stationIndex === idx;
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
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'overview'}
          className={`learning-control ${viewMode === 'overview' ? 'primary-action' : ''}`}
          onClick={() => setViewMode('overview')}
        >
          OSPE Overview Plate (A–D)
        </button>
      </div>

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
                  Station {stationIndex + 1} of {STATIONS.length} · {station.title}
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
                  src={assetUrl(`media/joint_movements/${station.imageFile}`)}
                  alt={`Anatomical spotter visual for ${station.title}`}
                  draggable={false}
                  style={{ objectFit: 'contain' }}
                />

                <div className="u01-pin-layer">
                  {station.targets.map((t, idx) => {
                    const isSelected = idx === focusIndex;
                    const isDone = Boolean(saved[answerKey(station.id, t.pin)]);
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
                const isSeen = Boolean(saved[answerKey(station.id, t.pin)]);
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
                onClick={() => selectStation((stationIndex - 1 + STATIONS.length) % STATIONS.length)}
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
