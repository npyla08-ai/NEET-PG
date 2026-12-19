import { useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type FocusKey = 'overview' | 'plane' | 'axis' | 'movement';

type FocusPreset = {
  key: FocusKey;
  buttonLabel: string;
  t: number;
  originX: number;
  originY: number;
  title: string;
  text: string;
  rule: string;
};

const FOCUS_PRESETS: FocusPreset[] = [
  {
    key: 'overview',
    buttonLabel: 'Full animation overview',
    t: 0,
    originX: 50,
    originY: 50,
    title: 'Complete orientation',
    text: 'Watch how the anatomical plane appears, then how the axis and example movement are introduced.',
    rule: 'Plane and axis are different geometric concepts',
  },
  {
    key: 'plane',
    buttonLabel: '1 · Sagittal plane',
    t: 2.2,
    originX: 56,
    originY: 42,
    title: 'Midsagittal plane',
    text: 'A vertical anteroposterior sheet passes through the median line and divides the body into equal right and left halves.',
    rule: 'Sagittal plane: front–back + vertical dimensions',
  },
  {
    key: 'axis',
    buttonLabel: '2 · Mediolateral axis',
    t: 4.0,
    originX: 56,
    originY: 36,
    title: 'Mediolateral (transverse) axis',
    text: 'The horizontal line across the body illustrates the side-to-side direction of the axis perpendicular to the sagittal plane.',
    rule: 'Axis direction = left–right',
  },
  {
    key: 'movement',
    buttonLabel: '3 · Shoulder flexion',
    t: 6.5,
    originX: 60,
    originY: 34,
    title: 'Shoulder flexion',
    text: 'The arm moves anteriorly in an example of motion in the sagittal plane. The relevant joint rotation is around a mediolateral axis.',
    rule: 'Movement IN the plane, AROUND its perpendicular axis',
  },
];

const QUIZ_CHOICES = [
  { id: 'ap', label: 'Anteroposterior axis', correct: false },
  { id: 'ml', label: 'Mediolateral axis', correct: true },
  { id: 'long', label: 'Longitudinal axis', correct: false },
];

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `0:${String(s).padStart(2, '0')}`;
}

export function SagittalPlaneInteractiveLab() {
  const [focused, setFocused] = useState<FocusKey>('overview');
  const [scale, setScale] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(7.93);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { t } = useLanguage();
  const focusPresets = useTranslatedObject(FOCUS_PRESETS);
  const quizChoices = useTranslatedObject(QUIZ_CHOICES);

  const preset = focusPresets.find((p) => p.key === focused) ?? focusPresets[0];

  function selectFocus(key: FocusKey) {
    const next = FOCUS_PRESETS.find((p) => p.key === key) ?? FOCUS_PRESETS[0];
    setFocused(key);
    if (key === 'overview') {
      setScale(1);
    }
    setCurrentTime(next.t);
    if (videoRef.current) {
      videoRef.current.currentTime = next.t;
    }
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

  const showPlaneMark = showLabels && currentTime >= 1.3 && currentTime <= 7.9 && (focused === 'overview' || focused === 'plane');
  const showAxisMark = showLabels && currentTime >= 3.0 && currentTime <= 7.9 && (focused === 'overview' || focused === 'axis');
  const showMovementMark = showLabels && currentTime >= 5.6 && currentTime <= 7.7 && focused === 'movement';

  const pickedChoice = QUIZ_CHOICES.find((c) => c.id === selectedAnswer);

  return (
    <section className="sp-lab-card" aria-label="Sagittal Plane and Mediolateral Axis Interactive Lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>
            INTERACTIVE ANIMATED LAB · REFERENCE PLANES &amp; AXES
          </span>
          <h3>Sagittal Plane &amp; Mediolateral Axis</h3>
          <p className="muted">
            Explore the vertical sagittal sheet, its perpendicular mediolateral axis, and anterior shoulder flexion in motion. Select a concept to seek the clip; use Manual zoom whenever you want to zoom in.
          </p>
        </div>
        <span className="badge-soft">Google Flow Clip · Sagittal</span>
      </div>

      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head">
            <b>Sagittal plane &amp; axis animation</b>
            <small>Clip 1 · median plane &amp; flexion</small>
          </div>

          <div className="sp-vid">
            <div
              className="sp-video-frame"
              style={{
                transformOrigin: scale <= 1 ? '50% 50%' : `${preset.originX}% ${preset.originY}%`,
                transform: `scale(${scale})`,
              }}
            >
              <video
                ref={videoRef}
                src={assetUrl('media/sagittal_plane_mediolateral_axis.mp4')}
                playsInline
                preload="auto"
                muted
                aria-label="Sagittal anatomical plane animation"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                }}
              >
                Your browser does not support embedded MP4 video.
              </video>

              <div className="sg-marks" aria-hidden="true">
                {showPlaneMark && <span className="sg-marker sg-mark-plane">{t('Midsagittal plane')}</span>}
                {showAxisMark && <span className="sg-marker sg-mark-axis">{t('Mediolateral axis')}</span>}
                {showMovementMark && <span className="sg-marker sg-mark-movement">{t('Shoulder flexion')}</span>}
              </div>
            </div>
          </div>

          <div className="sp-tools">
            <div className="sp-actions">
              <button type="button" className="sp-smallbtn primary" onClick={togglePlay}>
                {isPlaying ? 'Ⅱ Pause' : '▶ Play'}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleRestart}>
                ↺ Restart
              </button>
              <button type="button" className="sp-smallbtn" onClick={() => selectFocus('overview')}>
                Reset view
              </button>
              <label className="sp-speed-label">
                Speed{' '}
                <select value={speed} onChange={(e) => handleSpeedChange(Number(e.target.value))}>
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={1.5}>1.5×</option>
                  <option value={2}>2×</option>
                </select>
              </label>
              <span className="sp-time">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="sg-seek">Timeline</label>
              <input
                id="sg-seek"
                type="range"
                min={0}
                max={duration || 7.93}
                step={0.01}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
              />
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="sg-zoom">Manual zoom</label>
              <input
                id="sg-zoom"
                type="range"
                min={1}
                max={2.5}
                step={0.1}
                value={Math.max(1, Math.min(2.5, scale))}
                onChange={(e) => setScale(Number(e.target.value))}
              />
              <span className="sp-zoom-value">{scale.toFixed(1)}×</span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                />
                Show labels
              </label>
            </div>
          </div>

          <div className="sp-stage-note">
            Labels use approximate fixed-frame anchors and hide outside their relevant time range. Parasagittal, coronal, and transverse planes are compared interactively right below.
          </div>
        </div>

        <aside className="sp-lab-side" aria-label="Explore sagittal plane and axis concepts">
          <h4>{t('Explore a concept')}</h4>
          <p className="muted" style={{ margin: '4px 0 12px', fontSize: '13px' }}>
            {t('Choose a concept to seek the animation onto the plane, axis, or flexion arc. Use Manual zoom to zoom in.')}
          </p>
          <div className="sg-choices-col">
            {focusPresets.map((item) => (
              <button
                key={item.key}
                type="button"
                className="sp-term-btn"
                aria-pressed={focused === item.key}
                onClick={() => selectFocus(item.key)}
              >
                {item.buttonLabel}
              </button>
            ))}
          </div>

          <div className="sp-explain" aria-live="polite">
            <strong>{preset.title}</strong>
            <p>{preset.text}</p>
            <span className="sg-rule-pill">{preset.rule}</span>
          </div>

          <div className="sg-legend" aria-label="Core rule summary">
            <span>{t('Plane = sheet of movement')}</span>
            <span>{t('Axis = line of rotation')}</span>
            <span>{t('Axis perpendicular to plane')}</span>
          </div>
        </aside>
      </div>

      <div className="sp-quiz-box">
        <h4>{t('Check your understanding')}</h4>
        <div className="sp-quiz-q" style={{ borderTop: 0, marginTop: '6px', paddingTop: 0 }}>
          <b>{t('Which axis is perpendicular to the sagittal plane?')}</b>
          <div className="sp-quiz-choices">
            {quizChoices.map((c) => {
              const chosen = selectedAnswer === c.id;
              const cls = chosen ? (c.correct ? 'correct' : 'wrong') : '';
              return (
                <button
                  key={c.id}
                  type="button"
                  className={cls}
                  onClick={() => setSelectedAnswer(c.id)}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          {pickedChoice && (
            <p className="sp-quiz-feedback" aria-live="polite">
              {pickedChoice.correct
                ? 'Correct — the mediolateral axis is perpendicular to the sagittal plane.'
                : 'Try again: identify the direction that passes from the patient’s right to left.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
