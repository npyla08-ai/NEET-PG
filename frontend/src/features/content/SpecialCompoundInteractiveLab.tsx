import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type CompoundLessonId = 'forearm' | 'foot' | 'thumb' | 'jaw_open' | 'jaw_translate' | 'scapula';

type CompoundMuscle = {
  name: string;
  role: string;
};

type CompoundLesson = {
  id: CompoundLessonId;
  name: string;
  tag: string;
  state: 'usable' | 'review' | 'correct';
  short: string;
  concept: string;
  muscles: CompoundMuscle[];
  caution: string;
  question: string;
  options: string[];
  answerIndex: number;
};

type LabelGuide = {
  name: string;
  boxX: number;
  boxY: number;
  pointX: number;
  pointY: number;
};

const COMPOUND_LESSONS: CompoundLesson[] = [
  {
    id: 'forearm',
    name: 'Forearm pronation & supination',
    tag: 'Requires motion verification',
    state: 'review',
    short: 'Pronator and supinator actions at the radioulnar joints.',
    concept:
      'The radius rotates relative to the ulna at both the proximal and distal radioulnar joints. Pronation crosses the radius over the ulna; supination uncrosses them.',
    muscles: [
      { name: 'Pronator quadratus', role: 'Prime pronator · anterior interosseous nerve (median branch)' },
      { name: 'Pronator teres', role: 'Assists rapid/resisted pronation · median nerve' },
      { name: 'Supinator', role: 'Supination · deep branch of radial nerve' },
      { name: 'Biceps brachii', role: 'Powerful supinator, particularly with flexed elbow · musculocutaneous nerve' },
    ],
    caution:
      'An exposed forearm and apparent hand turn are visible, but the internal radius–ulna relationship is not verifiable from the sampled footage.',
    question: 'Which joints primarily produce pronation/supination?',
    options: ['Proximal and distal radioulnar joints', 'Humeroulnar joint alone', 'Radiocarpal joint'],
    answerIndex: 0,
  },
  {
    id: 'foot',
    name: 'Foot inversion & eversion',
    tag: 'Regenerate recommended',
    state: 'correct',
    short: 'Sole turning medially versus laterally.',
    concept:
      'Inversion turns the sole medially; eversion turns it laterally. These movements chiefly involve the subtalar and transverse tarsal complexes, rather than simple up/down talocrural motion.',
    muscles: [
      { name: 'Tibialis posterior', role: 'Major invertor · tibial nerve' },
      { name: 'Tibialis anterior', role: 'Inversion with dorsiflexion · deep fibular nerve' },
      { name: 'Fibularis longus', role: 'Eversion and plantarflexion · superficial fibular nerve' },
      { name: 'Fibularis brevis', role: 'Eversion · superficial fibular nerve' },
    ],
    caution:
      'The shown side-view motion appears predominantly up-and-down at the ankle, not a clearly identifiable turn of the sole inward and outward. Do not treat this video as a verified inversion/eversion demonstration.',
    question: 'Which movement turns the sole toward the midline?',
    options: ['Eversion', 'Inversion', 'Dorsiflexion'],
    answerIndex: 1,
  },
  {
    id: 'thumb',
    name: 'Sequential thumb opposition',
    tag: 'Fingertip sequence incomplete',
    state: 'review',
    short: 'Opposition across the palm at the first carpometacarpal joint.',
    concept:
      'Thumb opposition combines abduction, flexion and medial rotation of the first metacarpal; sequential fingertip contact demonstrates functional dexterity. Opponens pollicis is supplied primarily by the recurrent branch of the median nerve.',
    muscles: [
      { name: 'Opponens pollicis', role: 'Produces rotation of first metacarpal · recurrent median branch' },
      { name: 'Abductor pollicis brevis', role: 'Assists thumb abduction · recurrent median branch' },
      { name: 'Flexor pollicis brevis', role: 'Assists thumb flexion · mainly median recurrent branch' },
    ],
    caution:
      'The thumb moves toward the fingers, but the sampled frames do not reliably demonstrate separate, complete pulp-to-pulp contact with index, middle, ring and little fingers.',
    question: 'Which joint is most important for true thumb opposition?',
    options: ['Thumb interphalangeal joint', 'First carpometacarpal joint', 'Fifth metacarpophalangeal joint'],
    answerIndex: 1,
  },
  {
    id: 'jaw_open',
    name: 'Jaw elevation & depression',
    tag: 'Usable visual draft',
    state: 'usable',
    short: 'TMJ rotation and translation during jaw opening and closing.',
    concept:
      'During mouth opening, the mandibular condyle initially rotates and then translates anteriorly during wider opening. Masseter, temporalis and medial pterygoid are important elevators. Suprahyoid muscles assist depression.',
    muscles: [
      { name: 'Masseter', role: 'Elevates mandible · mandibular nerve (V3)' },
      { name: 'Temporalis', role: 'Elevates; posterior fibers assist retrusion · V3' },
      { name: 'Medial pterygoid', role: 'Elevates and assists protrusion · V3' },
      { name: 'Lateral pterygoid', role: 'Assists condylar translation during opening · V3' },
    ],
    caution:
      'Jaw opening/closing is visible, but exact intra-articular disc motion and deep pterygoid geometry cannot be validated from the rendered surface.',
    question: 'What happens at the TMJ during wider mouth opening?',
    options: ['Only rotation, no translation', 'Initial rotation followed by translation', 'Only lateral glide'],
    answerIndex: 1,
  },
  {
    id: 'jaw_translate',
    name: 'Jaw protrusion & retrusion',
    tag: 'Regenerate recommended',
    state: 'correct',
    short: 'Anterior and posterior translation of the mandible.',
    concept:
      'Protrusion moves the mandible forward relative to the cranium, involving anterior condylar translation. The lateral pterygoids contribute to protrusion; posterior temporalis fibers assist retrusion.',
    muscles: [
      { name: 'Lateral pterygoid', role: 'Major protrusive action · V3' },
      { name: 'Medial pterygoid', role: 'Assists protrusion · V3' },
      { name: 'Posterior temporalis', role: 'Retrudes the mandible · V3' },
    ],
    caution:
      'The sampled footage includes obvious jaw opening; a distinct forward-and-back movement of the chin with the mouth minimally open is not established. This should not be labeled a verified protrusion/retrusion animation.',
    question: 'Which muscle helps retract the mandible?',
    options: ['Posterior fibers of temporalis', 'Anterior belly of digastric alone', 'Orbicularis oris'],
    answerIndex: 0,
  },
  {
    id: 'scapula',
    name: 'Scapular protraction & winging',
    tag: 'Winging needs verification',
    state: 'review',
    short: 'Scapular translation along the thoracic wall.',
    concept:
      'Serratus anterior protracts and stabilizes the scapula against the thoracic wall. Long thoracic nerve injury can cause medial scapular winging, most apparent during forward pushing.',
    muscles: [
      { name: 'Serratus anterior', role: 'Protraction/stabilization · long thoracic nerve C5–C7' },
      { name: 'Trapezius', role: 'Scapular stabilization; upward rotation · spinal accessory nerve' },
      { name: 'Rhomboids', role: 'Retract and stabilize scapulae · dorsal scapular nerve' },
    ],
    caution:
      'Posterior scapular movement is visible, but the key diagnostic finding—right medial scapular border lifting away from the rib cage—is not convincingly established.',
    question: 'Injury to which nerve commonly causes medial scapular winging?',
    options: ['Axillary nerve', 'Long thoracic nerve', 'Suprascapular nerve'],
    answerIndex: 1,
  },
];

const LABEL_GUIDES: Record<CompoundLessonId, LabelGuide[]> = {
  forearm: [{ name: 'Forearm region', boxX: 105, boxY: 142, pointX: 485, pointY: 286 }],
  foot: [{ name: 'Ankle region', boxX: 780, boxY: 124, pointX: 540, pointY: 340 }],
  thumb: [{ name: 'Thenar region', boxX: 100, boxY: 115, pointX: 500, pointY: 315 }],
  jaw_open: [{ name: 'TMJ region', boxX: 760, boxY: 112, pointX: 550, pointY: 250 }],
  jaw_translate: [{ name: 'TMJ region', boxX: 760, boxY: 112, pointX: 550, pointY: 250 }],
  scapula: [{ name: 'Scapular region', boxX: 92, boxY: 124, pointX: 470, pointY: 245 }],
};

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Interactive video lab for Special Compound Movements: Forearm, Foot, Jaw & Scapula (ANAT-S01-C01-U02-s2).
 */
export function SpecialCompoundInteractiveLab() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [labelsOn, setLabelsOn] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [answersByLesson, setAnswersByLesson] = useState<Partial<Record<CompoundLessonId, number>>>({});
  const [videoError, setVideoError] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { t } = useLanguage();
  const translatedLessons = useTranslatedObject(COMPOUND_LESSONS);
  const translatedGuides = useTranslatedObject(LABEL_GUIDES);

  const lesson = translatedLessons[activeIndex];
  const rawLesson = COMPOUND_LESSONS[activeIndex];
  const guides = translatedGuides[rawLesson.id];
  const effectiveLabelsOn = labelsOn && scale <= 1.01;
  const showLine = currentTime < 0.55 || currentTime > duration - 0.55;
  const chosenOption = answersByLesson[lesson.id];
  const isAnswered = chosenOption !== undefined;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = speed;
  }, [speed, activeIndex]);

  function selectLesson(idx: number) {
    setActiveIndex(idx);
    setScale(1);
    setCurrentTime(0);
    setDuration(8);
    setIsPlaying(false);
    setVideoError(false);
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

  function handleStepSeconds(delta: number) {
    const vid = videoRef.current;
    if (!vid) return;
    const maxDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : duration;
    const next = Math.max(0, Math.min(maxDur, (vid.currentTime || 0) + delta));
    vid.currentTime = next;
    setCurrentTime(next);
  }

  function handleSeek(nextSec: number) {
    setCurrentTime(nextSec);
    if (videoRef.current) {
      videoRef.current.currentTime = nextSec;
    }
  }

  function handleToggleFocus() {
    setScale((prev) => (prev > 1.01 ? 1 : 1.25));
  }

  function handleToggleLabels() {
    if (scale > 1.01) {
      setScale(1);
      setLabelsOn(true);
    } else {
      setLabelsOn((prev) => !prev);
    }
  }

  function handleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  return (
    <section className="sp-lab-card" aria-label="Special Compound Movements Interactive Lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>
            {t('INTERACTIVE MOVEMENT LAB · 6 SPECIAL COMPOUND ANIMATIONS')}
          </span>
          <h3>{t('Special Compound Movements: Forearm, Foot, Jaw & Scapula')}</h3>
          <p className="muted">
            {t('Forearm · Foot · Thumb · Temporomandibular joint · Scapula. Animations open at normal 1.0× view; use Manual zoom or Focus whenever you want to zoom in.')}
          </p>
        </div>
        <span className={`jm-status-chip ${lesson.state === 'usable' ? '' : 'warn'}`}>
          {lesson.tag}
        </span>
      </div>

      {/* 6-Movement Selector Bar */}
      <div className="jm-lesson-strip" role="tablist" aria-label="Special compound movements">
        {translatedLessons.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            className={`sp-term-btn jm-lesson-tab ${idx === activeIndex ? 'active' : ''}`}
            onClick={() => selectLesson(idx)}
          >
            <strong>{String(idx + 1).padStart(2, '0')} · {item.name}</strong>
            <span>{item.tag}</span>
          </button>
        ))}
      </div>

      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head">
            <b>{lesson.name}</b>
            <small>Movement {activeIndex + 1} of {COMPOUND_LESSONS.length}</small>
          </div>

          <div className="sp-vid" ref={stageRef}>
            <div
              className="sp-video-frame"
              style={{
                transformOrigin: '50% 50%',
                transform: `scale(${scale})`,
              }}
            >
              <video
                key={lesson.id}
                ref={videoRef}
                src={assetUrl(`media/special_compound/${lesson.id}.mp4`)}
                playsInline
                loop
                muted
                preload="metadata"
                aria-label={`${lesson.name} movement animation`}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                }}
                onError={() => setVideoError(true)}
              >
                Your browser does not support embedded MP4 video.
              </video>
            </div>

            {effectiveLabelsOn && (
              <svg
                className="nx-svg-overlay"
                viewBox="0 0 1000 562.5"
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                {guides.map((g) => {
                  const width = Math.min(420, Math.max(145, g.name.length * 9 + 24));
                  const boxX = g.boxX >= 500 ? Math.min(g.boxX, 990 - width) : g.boxX;
                  const lineX1 = boxX < 500 ? boxX + width : boxX;
                  return (
                    <g key={g.name}>
                      {showLine && (
                        <line
                          className="jm-callout-line"
                          style={{ strokeWidth: 1.5, strokeDasharray: '3 5' }}
                          x1={lineX1}
                          y1={g.boxY + 14.5}
                          x2={g.pointX}
                          y2={g.pointY}
                        />
                      )}
                      <rect
                        className="jm-callout-box"
                        x={boxX}
                        y={g.boxY}
                        width={width}
                        height={29}
                        rx={9}
                        ry={9}
                      />
                      <text className="jm-callout-text" style={{ fontSize: '12px' }} x={boxX + 12} y={g.boxY + 19}>
                        {g.name}
                      </text>
                      {showLine && (
                        <circle className="jm-callout-dot" cx={g.pointX} cy={g.pointY} r={4.5} />
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          <div className="sp-tools">
            <div className="sp-actions">
              <button type="button" className="sp-smallbtn primary" onClick={togglePlay}>
                {isPlaying ? '❚❚ Pause' : '▶ Play'}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleRestart}>
                ↺ Restart
              </button>
              <button type="button" className="sp-smallbtn" onClick={() => handleStepSeconds(-2)}>
                −2s
              </button>
              <button type="button" className="sp-smallbtn" onClick={() => handleStepSeconds(2)}>
                +2s
              </button>
              <button
                type="button"
                className="sp-smallbtn"
                aria-pressed={scale > 1.01}
                onClick={handleToggleFocus}
              >
                {scale > 1.01 ? 'Focus: On' : 'Focus: Off'}
              </button>
              <button
                type="button"
                className="sp-smallbtn"
                aria-pressed={effectiveLabelsOn}
                onClick={handleToggleLabels}
              >
                {effectiveLabelsOn ? 'Labels: On' : 'Labels: Off'}
              </button>
              <button type="button" className="sp-smallbtn" onClick={handleFullscreen}>
                Fullscreen
              </button>
              <label className="sp-speed-label">
                Speed{' '}
                <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                  <option value={0.5}>0.5×</option>
                  <option value={0.75}>0.75×</option>
                  <option value={1}>1×</option>
                  <option value={1.25}>1.25×</option>
                  <option value={1.5}>1.5×</option>
                </select>
              </label>
              <span className="sp-time">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="sc-seek">Timeline</label>
              <input
                id="sc-seek"
                type="range"
                min={0}
                max={duration || 8}
                step={0.05}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
              />
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="sc-zoom">Manual zoom</label>
              <input
                id="sc-zoom"
                type="range"
                min={1}
                max={2}
                step={0.05}
                value={Math.max(1, Math.min(2, scale))}
                onChange={(e) => setScale(Number(e.target.value))}
              />
              <span className="sp-zoom-value">{scale.toFixed(2).replace(/\.00$/, '.0')}×</span>
            </div>
          </div>

          <div className="sp-stage-note">
            {videoError
              ? 'Video clip could not be loaded. Check media/special_compound assets.'
              : 'Side labels remain fixed; start/end connectors hide during movement. Zooming above 1.0× hides labels so overlays stay aligned.'}
          </div>
        </div>

        <aside className="sp-lab-side" aria-label="Movement concept and muscle innervation">
          <div className="sp-explain" style={{ marginTop: 0 }}>
            <strong>{t('Understand the movement')}</strong>
            <p>{lesson.concept}</p>
          </div>

          <div className="jm-side-block">
            <h4>{t('Muscles & innervation')}</h4>
            <div className="jm-muscles-list">
              {lesson.muscles.map((m) => (
                <div key={m.name} className="jm-muscle-item">
                  <strong>{m.name}</strong>
                  <span>{m.role}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="jm-caveat">
            <strong>{t('Video review note')}:</strong> {lesson.caution}
          </div>
        </aside>
      </div>

      <div className="sp-quiz-box">
        <h4>{t('Quick self-check')} · {lesson.name}</h4>
        <div className="sp-quiz-q" style={{ borderTop: 0, marginTop: '6px', paddingTop: 0 }}>
          <b>{lesson.question}</b>
          <div className="sp-quiz-choices">
            {lesson.options.map((opt, idx) => {
              const isPicked = isAnswered && chosenOption === idx;
              const isCorrectOption = isAnswered && idx === lesson.answerIndex;
              const cls = isCorrectOption ? 'correct' : isPicked ? 'wrong' : '';
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  onClick={() => {
                    if (isAnswered) return;
                    setAnswersByLesson((prev) => ({ ...prev, [lesson.id]: idx }));
                  }}
                >
                  {String.fromCharCode(65 + idx)}. {opt}
                </button>
              );
            })}
          </div>
          {isAnswered && (
            <p className="sp-quiz-feedback" aria-live="polite">
              {chosenOption === lesson.answerIndex
                ? 'Correct.'
                : `Correct answer: ${lesson.options[lesson.answerIndex]}`}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
