import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import frameAnchorsData from './jointMovementsAnchors.json';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type MovementLessonId = 'elbow' | 'knee' | 'abduction' | 'rotation' | 'circumduction' | 'elevation';

type MovementPhase = {
  start: number;
  end: number;
  title: string;
  explanation: string;
};

type MuscleRole = {
  name: string;
  role: string;
};

type MovementLesson = {
  id: MovementLessonId;
  title: string;
  region: string;
  video: string;
  status: 'usable' | 'review' | 'limited';
  statusLabel: string;
  short: string;
  objective: string;
  phases: MovementPhase[];
  muscles: MuscleRole[];
  caveat: string;
  quiz: string;
  options: string[];
  correct: number;
  rationale: string;
};

type FollowTrack = {
  label: string;
  side: 'left' | 'right';
  ly: number;
};

type FrameAnchorSet = {
  fps: number;
  dots: number[][][];
};

const FRAME_ANCHORS = frameAnchorsData as Record<MovementLessonId, FrameAnchorSet>;

const MOVEMENT_LESSONS: MovementLesson[] = [
  {
    id: 'elbow',
    title: 'Elbow flexion & extension',
    region: 'Upper limb · Hinge joint',
    video: '01_elbow.mp4',
    status: 'usable',
    statusLabel: 'Usable with review',
    short: 'The forearm approaches the upper arm and then returns toward extension.',
    objective: 'Distinguish elbow flexion from extension and identify the principal flexor and extensor muscle groups.',
    phases: [
      { start: 0, end: 1.0, title: 'Starting position', explanation: 'Observe the elbow angle in the initial frame.' },
      { start: 1.0, end: 3.8, title: 'Flexion', explanation: 'Elbow flexion decreases the angle between forearm and upper arm.' },
      { start: 3.8, end: 5.4, title: 'Returning through extension', explanation: 'The elbow opens as the forearm moves away from the upper arm.' },
      { start: 5.4, end: 8.01, title: 'End position', explanation: 'Compare with the beginning; note that the hand orientation also shifts.' },
    ],
    muscles: [
      { name: 'Biceps brachii', role: 'Elbow flexor; action is stronger in supination.' },
      { name: 'Brachialis', role: 'Major elbow flexor, deep to biceps; not directly resolvable in this footage.' },
      { name: 'Brachioradialis', role: 'Flexes elbow especially in neutral forearm position.' },
      { name: 'Triceps brachii', role: 'Principal active elbow extensor.' },
    ],
    caveat: 'The generated hand and forearm change orientation; do not interpret this as isolated elbow motion with a fixed forearm position.',
    quiz: 'Which muscle is the principal extensor of the elbow?',
    options: ['Triceps brachii', 'Brachialis', 'Biceps brachii'],
    correct: 0,
    rationale: 'Triceps brachii is the principal elbow extensor. Anconeus assists.',
  },
  {
    id: 'knee',
    title: 'Knee flexion & extension',
    region: 'Lower limb · Modified hinge joint',
    video: '02_knee.mp4',
    status: 'usable',
    statusLabel: 'Usable with review',
    short: 'The leg bends posteriorly at the knee and extends again.',
    objective: 'Recognize posterior knee flexion and identify flexors and extensors.',
    phases: [
      { start: 0, end: 1.2, title: 'Starting position', explanation: 'The knee begins near extension.' },
      { start: 1.2, end: 3.8, title: 'Flexion', explanation: 'The heel moves posteriorly toward the buttock.' },
      { start: 3.8, end: 5.6, title: 'Extension', explanation: 'The leg returns toward extension.' },
      { start: 5.6, end: 8.01, title: 'Review', explanation: 'Compare the direction with elbow flexion.' },
    ],
    muscles: [
      { name: 'Quadriceps femoris', role: 'Principal knee extensor.' },
      { name: 'Hamstrings', role: 'Important knee flexors (short head of biceps femoris is not a hip extensor).' },
      { name: 'Gastrocnemius', role: 'Assists knee flexion.' },
    ],
    caveat: 'Muscle boundaries in this generated view are not sufficiently distinct to label individual hamstring components with confidence.',
    quiz: 'During active knee extension, which muscle group is the prime mover?',
    options: ['Quadriceps femoris', 'Hamstrings', 'Gastrocnemius'],
    correct: 0,
    rationale: 'Quadriceps femoris extends the knee through the quadriceps tendon, patella, and patellar ligament.',
  },
  {
    id: 'abduction',
    title: 'Shoulder abduction & adduction',
    region: 'Upper limb · Glenohumeral joint',
    video: '03_abduction.mp4',
    status: 'usable',
    statusLabel: 'Usable with review',
    short: 'The arm moves away from the trunk to shoulder height and returns.',
    objective: 'Define abduction/adduction in the coronal plane, with middle deltoid and supraspinatus contributions.',
    phases: [
      { start: 0, end: 1.0, title: 'Starting position', explanation: 'Arm is beside the trunk.' },
      { start: 1.0, end: 3.6, title: 'Abduction', explanation: 'The upper limb moves laterally away from the midline.' },
      { start: 3.6, end: 5.1, title: 'Adduction begins', explanation: 'The arm starts descending toward the side.' },
      { start: 5.1, end: 8.01, title: 'Return', explanation: 'The arm rests beside the trunk.' },
    ],
    muscles: [
      { name: 'Middle deltoid', role: 'Important shoulder abductor, especially through the middle arc.' },
      { name: 'Supraspinatus', role: 'Assists initiation and throughout abduction; lies deep to trapezius.' },
      { name: 'Pectoralis major', role: 'Contributes to shoulder adduction.' },
      { name: 'Latissimus dorsi and teres major', role: 'Contribute to adduction.' },
    ],
    caveat: 'Supraspinatus is deep and cannot be securely identified from the exposed surface of this video; treat its role as explanatory text, not a visible highlighted fiber.',
    quiz: 'Moving the right arm laterally away from the trunk is called what?',
    options: ['Abduction', 'Adduction', 'Internal rotation'],
    correct: 0,
    rationale: 'Abduction carries a limb away from the body midline.',
  },
  {
    id: 'rotation',
    title: 'Shoulder medial & lateral rotation',
    region: 'Upper limb · Glenohumeral joint',
    video: '04_rotation.mp4',
    status: 'review',
    statusLabel: 'Movement needs verification',
    short: 'The flexed forearm moves inward toward the abdomen and outward again.',
    objective: 'Distinguish glenohumeral internal/external rotation from forearm pronation/supination.',
    phases: [
      { start: 0, end: 1.2, title: 'Starting posture', explanation: 'Elbow remains flexed next to the torso.' },
      { start: 1.2, end: 3.3, title: 'Inward movement', explanation: 'Forearm moves toward the abdomen; intended to illustrate medial rotation.' },
      { start: 3.3, end: 5.8, title: 'Outward movement', explanation: 'Forearm moves away from the abdomen; intended to illustrate lateral rotation.' },
      { start: 5.8, end: 8.01, title: 'End posture', explanation: 'Check elbow position and whether the humerus appears to rotate.' },
    ],
    muscles: [
      { name: 'Subscapularis', role: 'Major internal rotator, located on anterior surface of scapula (deep).' },
      { name: 'Pectoralis major, latissimus dorsi, teres major', role: 'Contribute to internal rotation.' },
      { name: 'Infraspinatus and teres minor', role: 'Major external rotators, positioned posteriorly (deep/not visible anteriorly).' },
      { name: 'Posterior deltoid', role: 'May assist external rotation.' },
    ],
    caveat: 'Although inward/outward forearm displacement is visible, anterior video alone does not prove the humerus is rotating without contribution from other joints. Deep rotator cuff muscles cannot be directly tracked here.',
    quiz: 'Which two rotator cuff muscles are important external rotators of the shoulder?',
    options: ['Infraspinatus and teres minor', 'Subscapularis and pectoralis major', 'Biceps brachii and brachialis'],
    correct: 0,
    rationale: 'Infraspinatus and teres minor are primary external rotators; they sit posteriorly rather than on the anterior shoulder surface.',
  },
  {
    id: 'circumduction',
    title: 'Shoulder circumduction',
    region: 'Upper limb · Multiaxial joint',
    video: '05_circumduction.mp4',
    status: 'limited',
    statusLabel: 'Full path not established',
    short: 'The arm traces a partial arc; the full three-dimensional cone is not clearly established.',
    objective: 'Understand circumduction as a coordinated sequence of flexion, abduction, extension, and adduction.',
    phases: [
      { start: 0, end: 1.0, title: 'Initial position', explanation: 'Arm begins near the side.' },
      { start: 1.0, end: 3.5, title: 'Arm sweeping away', explanation: 'Observe the upper limb tracing part of an arc.' },
      { start: 3.5, end: 5.6, title: 'Return sweep', explanation: 'The arm moves back toward the resting position.' },
      { start: 5.6, end: 8.01, title: 'Review the limitations', explanation: 'A true cone requires a sequential multi-plane sweep.' },
    ],
    muscles: [
      { name: 'Deltoid and supraspinatus', role: 'Contribute during abducting components.' },
      { name: 'Anterior deltoid and pectoralis major', role: 'Contribute during flexing components.' },
      { name: 'Posterior deltoid and latissimus dorsi', role: 'Contribute during extending components.' },
      { name: 'Pectoralis major, latissimus dorsi, teres major', role: 'Contribute during adducting components.' },
    ],
    caveat: 'This video does not conclusively show the full flexion -> abduction -> extension -> adduction cone. Use it as a partial demonstration only.',
    quiz: 'Circumduction is best described as which combination?',
    options: ['Flexion, abduction, extension and adduction', 'Pure longitudinal rotation', 'Elbow flexion and forearm supination'],
    correct: 0,
    rationale: 'Circumduction combines multiple angular movements and makes the distal part trace a cone-like path.',
  },
  {
    id: 'elevation',
    title: 'Shoulder abduction above 90°',
    region: 'Shoulder girdle · Scapulohumeral rhythm',
    video: '06_elevation.mp4',
    status: 'limited',
    statusLabel: 'Scapula not directly visible',
    short: 'The arm rises overhead; scapular upward rotation is not independently visible.',
    objective: 'Recognize continued arm elevation through coordinated glenohumeral and scapulothoracic movement.',
    phases: [
      { start: 0, end: 1.3, title: 'Starting posture', explanation: 'Arm begins near the side.' },
      { start: 1.3, end: 3.5, title: 'Early elevation', explanation: 'Deltoid and supraspinatus contribute to shoulder abduction.' },
      { start: 3.5, end: 6.1, title: 'Above shoulder level', explanation: 'Further elevation requires coordinated scapular upward rotation.' },
      { start: 6.1, end: 8.01, title: 'Overhead position', explanation: 'The arm approaches an overhead position.' },
    ],
    muscles: [
      { name: 'Deltoid and supraspinatus', role: 'Major contributors to humeral abduction.' },
      { name: 'Serratus anterior', role: 'Upwardly rotates and stabilizes the scapula.' },
      { name: 'Upper and lower trapezius', role: 'Work with serratus anterior in upward scapular rotation.' },
      { name: 'Rotator cuff', role: 'Helps stabilize and center the humeral head.' },
    ],
    caveat: 'This frontal video depicts elevation, but scapular upward rotation and the serratus anterior/trapezius force couple cannot be independently verified from visible frames.',
    quiz: 'Which muscle pair/group is central to upward rotation of the scapula?',
    options: ['Serratus anterior and trapezius', 'Biceps brachii and brachialis', 'Triceps brachii and anconeus'],
    correct: 0,
    rationale: 'Serratus anterior works with upper and lower trapezius to produce scapular upward rotation.',
  },
];

const FOLLOW_TRACKS: Record<MovementLessonId, FollowTrack[]> = {
  elbow: [
    { label: 'Biceps region', side: 'left', ly: 47 },
    { label: 'Elbow joint', side: 'left', ly: 83 },
  ],
  knee: [
    { label: 'Thigh / quadriceps', side: 'right', ly: 48 },
    { label: 'Knee joint', side: 'right', ly: 88 },
  ],
  abduction: [
    { label: 'Deltoid', side: 'left', ly: 49 },
    { label: 'Elbow joint', side: 'left', ly: 82 },
  ],
  rotation: [
    { label: 'Shoulder region', side: 'left', ly: 48 },
    { label: 'Elbow joint', side: 'left', ly: 83 },
  ],
  circumduction: [
    { label: 'Shoulder region', side: 'left', ly: 50 },
    { label: 'Distal hand path', side: 'right', ly: 209 },
  ],
  elevation: [
    { label: 'Deltoid', side: 'left', ly: 48 },
    { label: 'Elbow region', side: 'left', ly: 83 },
  ],
};

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Interactive video lab for Angular & Rotational Movements at Synovial Joints (ANAT-S01-C01-U02-s1).
 */
export function JointMovementsInteractiveLab() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [labelsOn, setLabelsOn] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [answersByLesson, setAnswersByLesson] = useState<Partial<Record<MovementLessonId, number>>>({});
  const [videoError, setVideoError] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { t } = useLanguage();
  const translatedLessons = useTranslatedObject(MOVEMENT_LESSONS);
  const translatedTracks = useTranslatedObject(FOLLOW_TRACKS);

  const lesson = translatedLessons[activeIndex];
  const rawLesson = MOVEMENT_LESSONS[activeIndex];
  const tracks = translatedTracks[rawLesson.id];
  const anchors = FRAME_ANCHORS[rawLesson.id];

  // Keep callouts off while zoomed so labels never point to shifted screen positions.
  const effectiveLabelsOn = labelsOn && scale <= 1.01;
  const startWindow = 0.55;
  const endWindow = 0.55;
  const showConnector = currentTime <= startWindow || currentTime >= duration - endWindow;

  const currentPhase =
    lesson.phases.find((p) => currentTime >= p.start && currentTime < p.end) ??
    lesson.phases[lesson.phases.length - 1];

  const chosenOption = answersByLesson[lesson.id];
  const isAnswered = chosenOption !== undefined;

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && !vid.paused && !vid.ended) {
        setCurrentTime(vid.currentTime || 0);
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeIndex]);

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

  function handleZoomChange(nextScale: number) {
    setScale(nextScale);
  }

  function handleToggleFocus() {
    if (scale > 1.01) {
      setScale(1);
    } else {
      setScale(1.3);
    }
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

  const focusOrigin = lesson.id === 'knee' ? '50% 56%' : '43% 34%';

  return (
    <section className="sp-lab-card" aria-label="Angular and Rotational Movements Interactive Lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>
            {t('INTERACTIVE MOVEMENT LAB · 6 REAL-VIDEO ANIMATIONS')}
          </span>
          <h3>{t('Angular & Rotational Movements at Synovial Joints')}</h3>
          <p className="muted">
            {t('Select any of the six joint movements below. Animations open at normal 1.0× view; use Manual zoom or Focus whenever you want to zoom in.')}
          </p>
        </div>
        <span className={`jm-status-chip ${lesson.status === 'usable' ? '' : 'warn'}`}>
          {lesson.statusLabel}
        </span>
      </div>

      {/* 6-Lesson Selector Bar */}
      <div className="jm-lesson-strip" role="tablist" aria-label="Movement lessons">
        {translatedLessons.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            className={`sp-term-btn jm-lesson-tab ${idx === activeIndex ? 'active' : ''}`}
            onClick={() => selectLesson(idx)}
          >
            <strong>{String(idx + 1).padStart(2, '0')} · {item.title}</strong>
            <span>{item.region}</span>
          </button>
        ))}
      </div>

      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head">
            <b>{lesson.title}</b>
            <small>{lesson.region}</small>
          </div>

          <div className="sp-vid" ref={stageRef}>
            <div
              className="sp-video-frame"
              style={{
                transformOrigin: scale <= 1 ? '50% 50%' : focusOrigin,
                transform: `scale(${scale})`,
              }}
            >
              <video
                key={lesson.id}
                ref={videoRef}
                src={assetUrl(`media/joint_movements/${lesson.video}`)}
                playsInline
                loop
                muted
                preload="metadata"
                aria-label={`${lesson.title} educational movement video`}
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
                viewBox="0 0 480 270"
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                {tracks.map((track, tIdx) => {
                  const frameList = anchors?.dots?.[tIdx];
                  const k = frameList && frameList.length > 0
                    ? Math.max(0, Math.min(frameList.length - 1, Math.round(currentTime * anchors.fps)))
                    : 0;
                  const point = frameList?.[k];
                  const boxWidth = Math.min(185, Math.max(58, track.label.length * 4.1 + 14));
                  const labelX = track.side === 'left' ? 8 : Math.max(8, 470 - boxWidth);
                  const labelY = track.ly;
                  const textEndX = track.side === 'left' ? labelX + boxWidth : labelX;
                  const textEndY = labelY + 7.5;
                  const hasConnector = Boolean(point && point[2] && showConnector);

                  return (
                    <g key={track.label}>
                      {hasConnector && point && (
                        <>
                          <line
                            className="jm-callout-line"
                            x1={point[0]}
                            y1={point[1]}
                            x2={textEndX}
                            y2={textEndY}
                          />
                          <circle className="jm-callout-dot" cx={point[0]} cy={point[1]} r={1.85} />
                        </>
                      )}
                      <rect className="jm-callout-box" x={labelX} y={labelY} width={boxWidth} height={15} rx={4} ry={4} />
                      <text className="jm-callout-text" x={labelX + 6} y={labelY + 10.2}>
                        {track.label}
                      </text>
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
              <label htmlFor="jm-seek">Timeline</label>
              <input
                id="jm-seek"
                type="range"
                min={0}
                max={duration || 8}
                step={0.05}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
              />
            </div>

            <div className="sp-zoom-row">
              <label htmlFor="jm-zoom">Manual zoom</label>
              <input
                id="jm-zoom"
                type="range"
                min={1}
                max={2}
                step={0.1}
                value={Math.max(1, Math.min(2, scale))}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
              />
              <span className="sp-zoom-value">{scale.toFixed(1)}×</span>
            </div>
          </div>

          <div className="sp-stage-note">
            {videoError
              ? t('Video clip could not be loaded. Check media/joint_movements assets.')
              : t('Side label names stay fixed; dotted connectors and focus dots appear at the start and end frames (1.0× view). Zooming above 1.0× hides labels so overlays never misalign.')}
          </div>
        </div>

        <aside className="sp-lab-side" aria-label="Movement breakdown and relevant muscles">
          <div className="sp-explain" style={{ marginTop: 0 }} aria-live="polite">
            <strong>{currentPhase.title}</strong>
            <p>{currentPhase.explanation}</p>
          </div>

          <div className="jm-side-block">
            <h4>{t('Learning objective')}</h4>
            <p>{lesson.objective}</p>
          </div>

          <div className="jm-side-block">
            <h4>{t('Relevant muscles')}</h4>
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
            <strong>{t('Visual-review note')}:</strong> {lesson.caveat}
          </div>
        </aside>
      </div>

      <div className="sp-quiz-box">
        <h4>{t('Quick self-check')} · {lesson.title}</h4>
        <div className="sp-quiz-q" style={{ borderTop: 0, marginTop: '6px', paddingTop: 0 }}>
          <b>{lesson.quiz}</b>
          <div className="sp-quiz-choices">
            {lesson.options.map((opt, idx) => {
              const isPicked = isAnswered && chosenOption === idx;
              const isCorrectOption = isAnswered && idx === lesson.correct;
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
              {chosenOption === lesson.correct ? 'Correct. ' : 'Not quite. '}
              {lesson.rationale}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
