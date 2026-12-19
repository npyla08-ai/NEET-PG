import { useCallback, useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type LabelTone = '' | 'blue' | 'gold';

type ConceptData = {
  key: string;
  name: string;
  description: string;
  focus: [number, number, number];
  labels: Array<[string, number, number, LabelTone]>;
};

const CONCEPTS: ConceptData[] = [
  {
    key: 'position',
    name: 'Standard position',
    description:
      'Body erect and facing forward; upper limbs at the sides, palms facing anteriorly, and feet flat and approximately together. This pose defines directional terminology regardless of the patient’s actual position.',
    focus: [50, 50, 1],
    labels: [
      ['Palm', 40.3, 52, ''],
      ['Palm', 60.1, 52, ''],
      ['Foot', 47.5, 86, 'blue'],
    ],
  },
  {
    key: 'sides',
    name: 'Patient right / left',
    description:
      'Right and left always refer to the patient. In this frontal view, patient right appears on the viewer’s left; patient left on the viewer’s right.',
    focus: [50, 31, 1.65],
    labels: [
      ['Patient right', 43, 27, 'blue'],
      ['Patient left', 57, 27, 'blue'],
    ],
  },
  {
    key: 'medial',
    name: 'Medial / lateral',
    description:
      'Medial means toward the median plane; lateral means away from it. In anatomical position, the ulna is medial to the radius. The central trunk landmark and outer shoulder landmarks illustrate the direction, not individual bones.',
    focus: [50, 37, 1.85],
    labels: [
      ['Medial', 49.4, 35, ''],
      ['Lateral', 43.3, 33, 'blue'],
      ['Lateral', 56.7, 33, 'blue'],
    ],
  },
  {
    key: 'proximal',
    name: 'Proximal / distal',
    description:
      'Proximal is nearer a limb’s attachment to the trunk; distal is farther away. The elbow is proximal to the wrist. Labels here follow the patient’s right upper limb (viewer’s left).',
    focus: [42.5, 39, 2.0],
    labels: [
      ['Proximal', 43.7, 28, ''],
      ['Distal', 40.1, 51.5, 'gold'],
    ],
  },
  {
    key: 'superior',
    name: 'Superior / inferior',
    description:
      'Superior means toward the head; inferior means toward the feet. These remain body-based directions regardless of whether the patient is upright or lying down.',
    focus: [50, 42, 1.28],
    labels: [
      ['Superior', 50, 14, ''],
      ['Inferior', 52.3, 70, 'gold'],
    ],
  },
  {
    key: 'anterior',
    name: 'Anterior / posterior',
    description:
      'Anterior means toward the front of the body and posterior toward the back. This video only shows an anterior view. Posterior structures cannot be directly identified in this clip.',
    focus: [50, 30, 1.75],
    labels: [['Anterior surface', 50, 31, '']],
  },
  {
    key: 'ipsi',
    name: 'Ipsilateral / contralateral',
    description:
      'Ipsilateral structures are on the same patient side (for example, right shoulder and right thigh). Contralateral structures are on opposite sides. Patient right stays the same even though it appears on the left of this frontal video.',
    focus: [50, 46, 1.45],
    labels: [
      ['Right shoulder', 43, 27, 'blue'],
      ['Right thigh', 47, 62, ''],
      ['Left thigh', 53, 62, 'gold'],
    ],
  },
  {
    key: 'palmar',
    name: 'Palmar / dorsal / plantar',
    description:
      'Palmar (volar) refers to the palm of the hand; dorsal refers to its back. Plantar refers to the sole of the foot. Here the palms are visible, but the soles and backs of the hands cannot be directly shown from this frontal perspective.',
    focus: [50, 49, 2.05],
    labels: [
      ['Palmar', 40.3, 52, ''],
      ['Palmar', 60.1, 52, ''],
    ],
  },
];

const KNOWLEDGE_QUESTIONS = [
  {
    id: 'q1',
    prompt: '1. In a frontal view, the patient’s right hand appears on which side of your screen?',
    answer: 'b',
    choices: [
      { id: 'a', label: 'Your right' },
      { id: 'b', label: 'Your left' },
    ],
  },
  {
    id: 'q2',
    prompt: '2. In standard anatomical position, how do the palms face?',
    answer: 'a',
    choices: [
      { id: 'a', label: 'Anteriorly (forward)' },
      { id: 'b', label: 'Posteriorly (backward)' },
    ],
  },
  {
    id: 'q3',
    prompt: '3. Which is more proximal: elbow or wrist?',
    answer: 'b',
    choices: [
      { id: 'a', label: 'Wrist' },
      { id: 'b', label: 'Elbow' },
    ],
  },
];

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function StandardPositionInteractiveLab() {
  const [activeKey, setActiveKey] = useState<string>('position');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [focusX, setFocusX] = useState<number>(50);
  const [focusY, setFocusY] = useState<number>(50);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(8);
  const [speed, setSpeed] = useState<number>(1);
  const [stageBounds, setStageBounds] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { t } = useLanguage();
  const translatedConcepts = useTranslatedObject(CONCEPTS);
  const translatedQuiz = useTranslatedObject(KNOWLEDGE_QUESTIONS);

  const activeConcept = translatedConcepts.find((c) => c.key === activeKey) ?? translatedConcepts[0];

  const measureStage = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setStageBounds({ width: rect.width, height: rect.height });
  }, []);

  useEffect(() => {
    measureStage();
    const el = stageRef.current;
    if (!el) return;
    const obs = new ResizeObserver(measureStage);
    obs.observe(el);
    window.addEventListener('resize', measureStage);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', measureStage);
    };
  }, [measureStage]);

  function selectConcept(concept: ConceptData) {
    setActiveKey(concept.key);
    setFocusX(concept.focus[0]);
    setFocusY(concept.focus[1]);
  }

  function handleResetZoom() {
    setZoom(1);
    setFocusX(50);
    setFocusY(50);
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

  function handleRestartVideo() {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    setCurrentTime(0);
  }

  function handleSeek(val: number) {
    const vid = videoRef.current;
    if (!vid || !Number.isFinite(vid.duration) || vid.duration <= 0) return;
    const nextTime = (val / 1000) * vid.duration;
    vid.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  function handleSpeedChange(nextSpeed: number) {
    setSpeed(nextSpeed);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextSpeed;
    }
  }

  const effectiveFocusX = zoom <= 1 ? 50 : focusX;
  const effectiveFocusY = zoom <= 1 ? 50 : focusY;
  const seekValue = duration > 0 ? Math.round((currentTime / duration) * 1000) : 0;

  return (
    <section className="sp-lab-card" aria-label="Standard Anatomical Position Interactive Lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>
            {t('INTERACTIVE ANIMATED LAB · VIDEO + TERMINOLOGY OVERLAYS')}
          </span>
          <h3>{t('Standard Anatomical Position Explorer')}</h3>
          <p className="muted">
            {t('Select a concept to overlay directional labels on the frontal animation, and use Magnification whenever you want to zoom in. Patient right and left never switch with the viewer.')}
          </p>
        </div>
        <span className="badge-soft">Google Flow Clip · V2</span>
      </div>

      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head">
            <b>Animated visual reference</b>
            <small>Clip 1 · frontal orientation</small>
          </div>

          <div className="sp-vid" ref={stageRef}>
            <div
              className="sp-video-frame"
              style={{
                transformOrigin: `${effectiveFocusX}% ${effectiveFocusY}%`,
                transform: `scale(${zoom})`,
              }}
            >
              <video
                ref={videoRef}
                src={assetUrl('media/standard_anatomical_position.mp4')}
                preload="auto"
                playsInline
                muted
                loop
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                }}
              >
                Your browser does not support MP4 playback.
              </video>
            </div>

            <span className="sp-video-badge">FRONTAL VIEW · PATIENT FACING YOU</span>

            {showLabels && stageBounds.width > 0 && stageBounds.height > 0 && (
              <div className="sp-overlays" aria-hidden="true">
                {activeConcept.labels.map(([label, lx, ly, tone], idx) => {
                  const sx = effectiveFocusX + zoom * (lx - effectiveFocusX);
                  const sy = effectiveFocusY + zoom * (ly - effectiveFocusY);
                  if (sx < 3 || sx > 97 || sy < 3 || sy > 97) return null;

                  const approxWidth = Math.min(stageBounds.width * 0.36, Math.max(72, label.length * 8.5 + 18));
                  const approxHeight = 26;
                  const safeX = Math.max(
                    approxWidth / 2 + 8,
                    Math.min(stageBounds.width - approxWidth / 2 - 8, (stageBounds.width * sx) / 100)
                  );
                  const above = (stageBounds.height * sy) / 100 - approxHeight - 12;
                  const below = (stageBounds.height * sy) / 100 + 12;
                  const yPos = Math.max(8, above >= 9 ? above : Math.min(below, stageBounds.height - approxHeight - 8));

                  return (
                    <span key={`${activeConcept.key}-${label}-${idx}`}>
                      <span className="sp-focus-dot" style={{ left: `${sx}%`, top: `${sy}%` }} />
                      <span
                        className={`sp-tag ${tone}`}
                        style={{
                          left: `${safeX}px`,
                          top: `${yPos}px`,
                          transform: 'translate(-50%, 0)',
                        }}
                      >
                        {label}
                      </span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="sp-tools">
            <div className="sp-actions">
              <button type="button" className="sp-smallbtn primary" onClick={togglePlay}>
                {isPlaying ? '❚❚ Pause' : '▶ Play'}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleRestartVideo}>
                ↺ Restart
              </button>
              <button
                type="button"
                className="sp-smallbtn"
                aria-pressed={showLabels}
                onClick={() => setShowLabels((prev) => !prev)}
              >
                Labels: {showLabels ? 'On' : 'Off'}
              </button>
              <label className="sp-speed-label">
                Speed{' '}
                <select
                  value={speed}
                  onChange={(e) => handleSpeedChange(Number(e.target.value))}
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={1.5}>1.5×</option>
                </select>
              </label>
              <span className="sp-time">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="sp-zoom-control">Magnification</label>
              <input
                id="sp-zoom-control"
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
              <span className="sp-zoom-value">{zoom.toFixed(1)}×</span>
              <button type="button" className="sp-smallbtn" onClick={handleResetZoom}>
                Reset view
              </button>
            </div>

            <label htmlFor="sp-seek" className="visuallyhidden">
              Video position
            </label>
            <input
              id="sp-seek"
              className="sp-seek"
              type="range"
              min={0}
              max={1000}
              value={seekValue}
              onChange={(e) => handleSeek(Number(e.target.value))}
            />
          </div>
          <div className="sp-stage-note">
            Fixed frontal animation with interactive zoomed annotations. Patient right stays on the viewer’s left across all magnification levels.
          </div>
        </div>

        <aside className="sp-lab-side" aria-label="Explore anatomical position terminology">
          <h4>{t('Explore the terminology')}</h4>
          <p className="muted" style={{ margin: '4px 0 12px', fontSize: '13px' }}>
            {t('Select a concept to display on-video labels. Use Magnification to zoom in.')}
          </p>
          <div className="sp-terms-grid">
            {translatedConcepts.map((concept) => (
              <button
                key={concept.key}
                type="button"
                className="sp-term-btn"
                aria-pressed={activeConcept.key === concept.key}
                onClick={() => selectConcept(concept)}
              >
                {concept.name}
              </button>
            ))}
          </div>
          <div className="sp-explain" aria-live="polite">
            <strong>{activeConcept.name}</strong>
            <p>{activeConcept.description}</p>
          </div>
          <p className="sp-tip">
            {t('Tip: Patient’s right sits on the left side of your screen in this frontal view.')}
          </p>
        </aside>
      </div>

      <div className="sp-quiz-box">
        <h4>{t('Quick Interactive Video Check')}</h4>
        <p className="muted" style={{ margin: '2px 0 10px', fontSize: '13px' }}>
          {t('Verify the three core orientation rules directly from the video lab.')}
        </p>
        {translatedQuiz.map((q) => {
          const picked = quizAnswers[q.id];
          const isCorrect = picked === q.answer;
          return (
            <div key={q.id} className="sp-quiz-q">
              <b>{q.prompt}</b>
              <div className="sp-quiz-choices">
                {q.choices.map((c) => {
                  const chosen = picked === c.id;
                  const stateClass = chosen ? (c.id === q.answer ? 'correct' : 'wrong') : '';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={stateClass}
                      onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: c.id }))}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              {picked && (
                <p className="sp-quiz-feedback" aria-live="polite">
                  {isCorrect
                    ? 'Correct. This is the standard anatomical reference relationship.'
                    : 'Not quite. Recheck the patient-centered directional reference and try again.'}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
