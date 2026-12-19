import { useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type RegionKey = 'forebrain' | 'brainstem' | 'both';
type DirectionKey = 'rostral' | 'caudal' | 'dorsal' | 'ventral';
type DirectionFilter = 'all' | DirectionKey;

type DirectionSpec = {
  dx: number;
  dy: number;
  desc: string;
};

const REGION_DATA: Record<'forebrain' | 'brainstem', Record<DirectionKey, DirectionSpec>> = {
  forebrain: {
    rostral: { dx: 1, dy: 0, desc: 'Toward frontal pole / nose' },
    caudal: { dx: -1, dy: 0, desc: 'Toward occipital end' },
    dorsal: { dx: 0, dy: -1, desc: 'Toward superior surface' },
    ventral: { dx: 0, dy: 1, desc: 'Toward inferior surface' },
  },
  brainstem: {
    rostral: { dx: 0, dy: -1, desc: 'Toward midbrain / head' },
    caudal: { dx: 0, dy: 1, desc: 'Toward spinal cord' },
    dorsal: { dx: -1, dy: 0, desc: 'Toward posterior / back' },
    ventral: { dx: 1, dy: 0, desc: 'Toward anterior / front' },
  },
};

const REGION_COLORS: Record<'forebrain' | 'brainstem', string> = {
  forebrain: '#65e4d8',
  brainstem: '#f5c86d',
};

const REGION_BUTTONS: { key: RegionKey; label: string }[] = [
  { key: 'forebrain', label: 'Forebrain' },
  { key: 'brainstem', label: 'Brainstem / spinal cord' },
  { key: 'both', label: 'Compare both' },
];

const DIRECTION_BUTTONS: { key: DirectionFilter; label: string }[] = [
  { key: 'all', label: 'Show all' },
  { key: 'rostral', label: 'Rostral' },
  { key: 'caudal', label: 'Caudal' },
  { key: 'dorsal', label: 'Dorsal' },
  { key: 'ventral', label: 'Ventral' },
];

const QUIZ_QUESTIONS = [
  {
    q: 'In the forebrain, which direction means toward the frontal pole?',
    a: ['Rostral', 'Caudal', 'Dorsal'],
    key: 0,
    why: 'Rostral points toward the frontal pole in the forebrain.',
  },
  {
    q: 'In the brainstem, dorsal generally points toward which side?',
    a: ['Anterior', 'Posterior', 'Inferior'],
    key: 1,
    why: 'Below the cephalic flexure, dorsal corresponds broadly to posterior.',
  },
  {
    q: 'Why can dorsal mean superior in the forebrain but posterior in the brainstem?',
    a: ['Cephalic flexure', 'Patient posture', 'MRI brightness'],
    key: 0,
    why: 'The neuraxis changes orientation at the cephalic flexure.',
  },
];

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `0:${String(s).padStart(2, '0')}`;
}

export function NeuraxisInteractiveLab() {
  const [region, setRegion] = useState<RegionKey>('both');
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  function jumpToCutawayIfEarly() {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.currentTime < 2) {
      vid.currentTime = 2.2;
      setCurrentTime(2.2);
    }
    vid.pause();
  }

  function handleRegionSelect(nextRegion: RegionKey) {
    setRegion(nextRegion);
    if (nextRegion === 'both') {
      setZoom(1);
    }
    jumpToCutawayIfEarly();
  }

  function handleDirectionSelect(nextDir: DirectionFilter) {
    setDirection(nextDir);
    jumpToCutawayIfEarly();
  }

  function handleReset() {
    setZoom(1);
    setRegion('both');
    setDirection('all');
  }

  function togglePlay() {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }

  function handleRestart() {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    setCurrentTime(0);
    vid.play().catch(() => {});
  }

  function toggleMute() {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  }

  function handleSeek(nextSec: number) {
    setCurrentTime(nextSec);
    if (videoRef.current) {
      videoRef.current.currentTime = nextSec;
    }
  }

  function handleSpeedChange(nextSpeed: number) {
    setSpeed(nextSpeed);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextSpeed;
    }
  }

  const { t } = useLanguage();
  const translatedRegionData = useTranslatedObject(REGION_DATA);
  const translatedRegionButtons = useTranslatedObject(REGION_BUTTONS);
  const translatedDirectionButtons = useTranslatedObject(DIRECTION_BUTTONS);
  const translatedQuiz = useTranslatedObject(QUIZ_QUESTIONS);

  const originX = region === 'forebrain' ? 52 : region === 'brainstem' ? 46 : 49;
  const originY = region === 'forebrain' ? 20 : region === 'brainstem' ? 48 : 34;

  const activeRegions: ('forebrain' | 'brainstem')[] =
    region === 'both' ? ['forebrain', 'brainstem'] : [region];
  const activeDirections: DirectionKey[] =
    direction === 'all'
      ? ['rostral', 'caudal', 'dorsal', 'ventral']
      : [direction];

  const showArrows = currentTime >= 1.65;

  const regionHeading =
    region === 'both'
      ? t('Comparing forebrain and brainstem')
      : region === 'forebrain'
        ? t('Forebrain directions')
        : t('Brainstem / spinal cord directions');

  const explanationText =
    direction === 'all'
      ? region === 'both'
        ? t('Notice the ~90° change in orientation across the bent neuraxis at the cephalic flexure. Arrows reflect directional conventions rather than a measured vector.')
        : region === 'forebrain'
          ? t('Toward the face = rostral; toward the posterior cerebrum = caudal; upward = dorsal; downward = ventral.')
          : t('Toward the midbrain = rostral; toward the spinal cord = caudal; toward the back = dorsal; toward the face = ventral.')
      : region === 'both'
        ? `${t('Forebrain')}: ${translatedRegionData.forebrain[direction].desc}. ${t('Brainstem')}: ${translatedRegionData.brainstem[direction].desc}.`
        : `${t(direction.toUpperCase())}: ${translatedRegionData[region][direction].desc}.`;

  const currentQuestion = translatedQuiz[questionIndex];

  return (
    <section className="sp-lab-card" aria-label="Neuraxis & Directional Terms Interactive Video Lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>
            {t('INTERACTIVE VIDEO LAB · NEURAXIS & CEPHALIC FLEXURE')}
          </span>
          <h3>{t('Neuraxis: Rostral · Caudal · Dorsal · Ventral')}</h3>
          <p className="muted">
            {t('Compare directional conventions above and below the cephalic flexure as the human forebrain bends roughly 90° relative to the brainstem and spinal cord.')}
          </p>
        </div>
        <div className="nx-pills">
          <span className="badge-soft">{t('Forebrain vs Brainstem')}</span>
          <span className="badge-soft">{t('Interactive Overlays')}</span>
        </div>
      </div>

      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head">
            <b>{t('Neuraxis Cutaway Video Stage')}</b>
            <small>{t('Face points screen right · Play or select region')}</small>
          </div>

          <div className="sp-vid">
            <div
              className="sp-video-frame nx-video-frame"
              style={{
                transformOrigin: `${originX}% ${originY}%`,
                transform: `scale(${zoom})`,
              }}
            >
              <video
                ref={videoRef}
                preload="auto"
                playsInline
                muted={isMuted}
                src={assetUrl('media/neuraxis_directional_terms.mp4')}
                onLoadedMetadata={(e) => {
                  if (Number.isFinite(e.currentTarget.duration)) {
                    setDuration(e.currentTarget.duration);
                  }
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
              />
              <svg
                className="nx-svg-overlay"
                viewBox="0 0 100 56.25"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="nx-arrowT"
                    markerWidth="4"
                    markerHeight="4"
                    refX="3"
                    refY="2"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M0 0 L4 2 L0 4 z" fill="#64e5d9" />
                  </marker>
                  <marker
                    id="nx-arrowY"
                    markerWidth="4"
                    markerHeight="4"
                    refX="3"
                    refY="2"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M0 0 L4 2 L0 4 z" fill="#f5c86d" />
                  </marker>
                </defs>
                {showArrows &&
                  activeRegions.flatMap((r) =>
                    activeDirections.map((d) => {
                      const { dx, dy } = REGION_DATA[r][d];
                      const x = r === 'forebrain' ? 54 : 46;
                      const y = r === 'forebrain' ? 15 : 35;
                      const dist = 8.2;
                      const xe = x + dx * dist;
                      const ye = y + dy * dist;
                      const tx = Math.max(7, Math.min(93, xe + dx * 3.4));
                      const ty = Math.max(6, Math.min(51, ye + dy * 3.4));
                      const labelText = d.charAt(0).toUpperCase() + d.slice(1);
                      return (
                        <g key={`${r}-${d}`}>
                          <line
                            x1={x}
                            y1={y}
                            x2={xe}
                            y2={ye}
                            stroke={REGION_COLORS[r]}
                            className="nx-svg-line"
                            markerEnd={`url(#${r === 'forebrain' ? 'nx-arrowT' : 'nx-arrowY'})`}
                          />
                          <text
                            x={tx}
                            y={ty}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            className="nx-svg-label"
                          >
                            {t(labelText)}
                          </text>
                        </g>
                      );
                    }),
                  )}
              </svg>
            </div>
            <div className="sp-video-badge">
              {showArrows ? t('Cutaway overlays active') : t('Play to 0:02 or click a region')}
            </div>
          </div>

          <div className="sp-tools">
            <div className="sp-actions">
              <button type="button" className="sp-smallbtn primary" onClick={togglePlay}>
                {isPlaying ? `⏸ ${t('Pause')}` : `▶ ${t('Play')}`}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleRestart}>
                ↺ Restart
              </button>
              <button
                type="button"
                className="sp-smallbtn"
                aria-pressed={isMuted}
                onClick={toggleMute}
              >
                {isMuted ? t('Muted') : t('Sound on')}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleReset}>
                {t('Reset view')}
              </button>
              <label className="sp-speed-label">
                {t('Speed')}
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => handleSpeedChange(Number(e.target.value))}
                >
                  <option value={0.5}>0.5×</option>
                  <option value={0.75}>0.75×</option>
                  <option value={1}>1×</option>
                  <option value={1.5}>1.5×</option>
                </select>
              </label>
              <span className="sp-time">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="nx-zoom">{t('Magnify')}</label>
              <input
                id="nx-zoom"
                type="range"
                min={1}
                max={2.5}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
              <span className="sp-zoom-value">{zoom.toFixed(1)}×</span>
            </div>

            <input
              className="sp-seek"
              type="range"
              min={0}
              max={duration || 8}
              step={0.02}
              value={currentTime}
              aria-label="Seek video"
              onChange={(e) => handleSeek(Number(e.target.value))}
            />
          </div>

          <div className="sp-stage-note">
            {t('Arrows appear once the anatomical cutaway is visible (≥ 1.7s). Labels indicate conceptual neuraxis conventions rather than measured 3D vectors.')}
          </div>
        </div>

        <aside className="sp-lab-side">
          <h4>1 · {t('Choose a region')}</h4>
          <p className="muted" style={{ fontSize: 12.5, margin: '4px 0 10px' }}>
            {t('Focus above or below the cephalic flexure, or compare both simultaneously.')}
          </p>

          <div className="nx-btn-row">
            {translatedRegionButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                className="sp-term-btn"
                aria-pressed={region === btn.key}
                onClick={() => handleRegionSelect(btn.key)}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <h4 style={{ marginTop: 14 }}>2 · {t('Choose a direction')}</h4>
          <div className="nx-btn-row" style={{ marginTop: 8 }}>
            {translatedDirectionButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                className="sp-term-btn"
                aria-pressed={direction === btn.key}
                onClick={() => handleDirectionSelect(btn.key)}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="sp-explain" aria-live="polite">
            <strong>
              {regionHeading}
              {direction === 'all' ? '' : ` · ${t(direction)}`}
            </strong>
            <p>{explanationText}</p>
          </div>

          <div className="nx-recap-grid">
            <div className="nx-fact-card">
              <strong>{t('Forebrain')}</strong>
              <span>{t('Rostral → face; caudal → back; dorsal → top; ventral → bottom.')}</span>
            </div>
            <div className="nx-fact-card">
              <strong>{t('Brainstem & cord')}</strong>
              <span>{t('Rostral → toward brain; caudal → toward cord; dorsal → back; ventral → front.')}</span>
            </div>
          </div>

          <p className="sp-tip">
            <strong>{t('Note:')}</strong> {t('In this side-profile video the face points toward screen right; screen left/right are not patient left/right.')}
          </p>
        </aside>
      </div>

      <div className="sp-quiz-box">
        <div className="nx-quiz-head">
          <h4>3 · {t('Quick concept check')}</h4>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setSelectedChoice(null);
              setQuestionIndex((prev) => (prev + 1) % translatedQuiz.length);
            }}
          >
            {t('Next question')} →
          </button>
        </div>

        <div className="sp-quiz-q">
          <b>
            {questionIndex + 1}/{translatedQuiz.length}. {currentQuestion.q}
          </b>
          <div className="sp-quiz-choices">
            {currentQuestion.a.map((choice, idx) => {
              const isChosen = selectedChoice === idx;
              const isCorrect = idx === currentQuestion.key;
              let cls = '';
              if (selectedChoice !== null && isChosen) {
                cls = isCorrect ? 'correct' : 'wrong';
              }
              return (
                <button
                  key={`${questionIndex}-${idx}`}
                  type="button"
                  className={cls}
                  onClick={() => setSelectedChoice(idx)}
                >
                  {choice}
                </button>
              );
            })}
          </div>
          <div className="sp-quiz-feedback" aria-live="polite">
            {selectedChoice === null
              ? t('Select an option above to check your understanding.')
              : selectedChoice === currentQuestion.key
                ? `✓ ${t('Correct.')} ${currentQuestion.why}`
                : `✗ ${t('Review convention:')} ${currentQuestion.why}`}
          </div>
        </div>
      </div>
    </section>
  );
}
