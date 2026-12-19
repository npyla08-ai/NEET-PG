import { useEffect, useState, type CSSProperties } from 'react';
import type { SpotterSet } from './contentLibrary';
import { LessonSpotterLab } from './LessonSpotterLab';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type TopicKey = 't1' | 't2' | 't3a' | 'overview';

type SpotterItem = {
  id: string;
  x: number;
  y: number;
  zoom: number;
  q: string;
  title: string;
  answer: string;
  detail: string;
  hint?: string;
  imageIndex?: number;
  view?: 'forebrain' | 'brainstem';
  vx?: number;
  vy?: number;
  dx?: number;
  dy?: number;
};

const T1_STANDARD_POSITION_SPOTTERS: SpotterItem[] = [
  {
    id: 'A',
    x: 39.6,
    y: 52.2,
    zoom: 1.85,
    q: 'The pin marks the hand on the viewer’s left. Which side of the patient is this?',
    title: 'Patient’s RIGHT hand',
    answer: 'Patient’s RIGHT hand',
    detail:
      'In an anterior view, patient right appears on the observer’s left. Anatomical laterality always follows the patient, not the clinician or viewer.',
    hint: 'Face-to-face views reverse the viewer’s apparent left–right relationship.',
  },
  {
    id: 'B',
    x: 60.3,
    y: 52.2,
    zoom: 1.85,
    q: 'The palm is visible at this pin. What is the anatomical term for this surface of the hand?',
    title: 'Palmar (volar) surface',
    answer: 'Palmar (volar) surface',
    detail:
      'The palmar or volar surface is the anterior surface of the hand in anatomical position. The dorsal surface is on the opposite side.',
    hint: 'In anatomical position, the palms face anteriorly.',
  },
  {
    id: 'C',
    x: 50,
    y: 28.5,
    zoom: 1.45,
    q: 'The pin lies along the central chest. What anatomical reference plane passes through the body’s midline?',
    title: 'Median (midsagittal) plane',
    answer: 'Median (midsagittal) plane',
    detail:
      'The median plane passes through the body midline and divides the body into right and left halves. “Medial” means closer to this plane.',
    hint: 'Distinguish the midline plane from any parallel parasagittal plane.',
  },
  {
    id: 'D',
    x: 44.7,
    y: 22,
    zoom: 1.8,
    q: 'The pin lies on the outer shoulder. Compared with the sternum, is this structure medial or lateral?',
    title: 'Lateral',
    answer: 'Lateral',
    detail:
      'Lateral means farther from the median plane. The shoulder lies lateral to the sternum. Medial and lateral retain the same meaning regardless of the viewer’s position.',
    hint: 'Compare distance from the median plane.',
  },
  {
    id: 'E',
    x: 57.5,
    y: 35.5,
    zoom: 1.9,
    q: 'The pin marks the elbow region. Relative to the wrist, is the elbow proximal or distal?',
    title: 'Proximal',
    answer: 'Proximal',
    detail:
      'The elbow is closer to the root of the upper limb than the wrist, so it is proximal to the wrist. Proximal and distal describe positions along a limb.',
    hint: 'For limbs, compare distance along the limb from its attachment to the trunk.',
  },
  {
    id: 'F',
    x: 46.2,
    y: 82.5,
    zoom: 1.8,
    q: 'The pin marks the lower leg near the ankle. Relative to the knee, is this location proximal or distal?',
    title: 'Distal',
    answer: 'Distal',
    detail:
      'The ankle region is farther from the root of the lower limb than the knee, so it is distal to the knee.',
    hint: 'The lower limb is attached to the trunk at the hip.',
  },
];

const T2_SAGITTAL_SPOTTERS: SpotterItem[] = [
  {
    id: 'A',
    x: 52.8,
    y: 26,
    zoom: 1.7,
    imageIndex: 0,
    q: 'Which anatomical reference plane is shown as the translucent vertical sheet?',
    title: 'Sagittal plane',
    answer: 'Sagittal plane',
    detail:
      'A sagittal plane runs from anterior to posterior and superior to inferior, dividing the body into right and left portions. The median (midsagittal) plane passes through the midline, creating equal halves. The frame provides a conceptual visualization; the exact sheet alignment is not a measured anatomical midline.',
  },
  {
    id: 'B',
    x: 65,
    y: 40,
    zoom: 2,
    imageIndex: 0,
    q: 'What is the name of the axis indicated by the glowing horizontal line?',
    title: 'Mediolateral (transverse) axis',
    answer: 'Mediolateral (transverse) axis',
    detail:
      'For a sagittal-plane movement, the corresponding axis runs from the patient’s right toward the patient’s left, perpendicular to the plane of motion. The line in this clip is a directional indicator; it does not precisely locate the shoulder joint’s instantaneous axis.',
  },
  {
    id: 'C',
    x: 53,
    y: 45.5,
    zoom: 2.1,
    imageIndex: 1,
    q: 'The forearm moves forward as the shoulder changes position. Which movement is being demonstrated?',
    title: 'Shoulder flexion',
    answer: 'Shoulder flexion',
    detail:
      'Moving the arm anteriorly at the shoulder is flexion and is described as motion in the sagittal plane around a mediolateral axis. This clip is illustrative rather than a measured biomechanical motion sequence.',
  },
  {
    id: 'D',
    x: 53,
    y: 40,
    zoom: 2.2,
    imageIndex: 0,
    q: 'At the highlighted crossing, what is the geometric relationship between a movement plane and its rotation axis?',
    title: 'Perpendicular (90°)',
    answer: 'Perpendicular (90°)',
    detail:
      'In the standard anatomical movement convention, the movement occurs within a plane and rotation is described about an axis perpendicular to that plane. For sagittal flexion/extension, this is the mediolateral axis.',
  },
];

const T3A_NEURAXIS_SPOTTERS: SpotterItem[] = [
  {
    id: 'A',
    view: 'forebrain',
    title: 'Forebrain — Rostral',
    q: 'In the forebrain, which direction does rostral indicate?',
    answer: 'Toward the frontal pole (the front/nose direction).',
    detail:
      'Above the cephalic flexure, rostral follows the forebrain’s long axis toward the frontal pole; in this lateral view it points toward the face.',
    x: 72,
    y: 28,
    zoom: 1.45,
    vx: 570,
    vy: 208,
    dx: 120,
    dy: 0,
  },
  {
    id: 'B',
    view: 'forebrain',
    title: 'Forebrain — Caudal',
    q: 'What does caudal mean within the forebrain?',
    answer: 'Toward the posterior cerebrum / occipital pole.',
    detail:
      'Forebrain caudal is directed toward the back of the cerebral hemisphere, unlike caudal in the spinal cord, which points inferiorly.',
    x: 30,
    y: 33,
    zoom: 1.45,
    vx: 405,
    vy: 228,
    dx: -110,
    dy: 0,
  },
  {
    id: 'C',
    view: 'forebrain',
    title: 'Forebrain — Dorsal',
    q: 'What direction is dorsal in the forebrain?',
    answer: 'Toward the superior cerebral surface.',
    detail:
      'Because the neuraxis bends, dorsal in the cerebrum is approximately superior, toward the upper cerebral cortex.',
    x: 49,
    y: 15,
    zoom: 1.45,
    vx: 475,
    vy: 195,
    dx: 0,
    dy: -102,
  },
  {
    id: 'D',
    view: 'forebrain',
    title: 'Forebrain — Ventral',
    q: 'What direction is ventral in the forebrain?',
    answer: 'Toward the inferior (basal) cerebral surface.',
    detail:
      'Ventral in the forebrain points approximately inferiorly, toward the underside of the cerebral hemispheres.',
    x: 57,
    y: 47,
    zoom: 1.45,
    vx: 550,
    vy: 170,
    dx: 0,
    dy: 108,
  },
  {
    id: 'E',
    view: 'brainstem',
    title: 'Brainstem — Rostral',
    q: 'For the brainstem below the forebrain bend, where does rostral point?',
    answer: 'Toward the upper brainstem / midbrain, in the direction of the head.',
    detail:
      'Along the lower neuraxis, rostral points superiorly toward the midbrain rather than horizontally toward the frontal pole.',
    x: 48,
    y: 49,
    zoom: 1.45,
    vx: 432,
    vy: 335,
    dx: 5,
    dy: -94,
  },
  {
    id: 'F',
    view: 'brainstem',
    title: 'Brainstem — Caudal',
    q: 'For the brainstem and upper spinal cord, where is caudal?',
    answer: 'Inferiorly, toward the spinal cord and feet.',
    detail: 'The brainstem continues into the spinal cord; caudal follows that continuation inferiorly.',
    x: 44,
    y: 83,
    zoom: 1.45,
    vx: 420,
    vy: 350,
    dx: 6,
    dy: 105,
  },
  {
    id: 'G',
    view: 'brainstem',
    title: 'Brainstem — Dorsal',
    q: 'On the brainstem, what does dorsal mean?',
    answer: 'Posteriorly, toward the back of the head.',
    detail:
      'In the brainstem, dorsal corresponds approximately to posterior. The subject faces right in this frame, so posterior is screen-left.',
    x: 35,
    y: 64,
    zoom: 1.45,
    vx: 440,
    vy: 345,
    dx: -91,
    dy: 0,
  },
  {
    id: 'H',
    view: 'brainstem',
    title: 'Brainstem — Ventral',
    q: 'On the brainstem, what does ventral mean?',
    answer: 'Anteriorly, toward the front of the head.',
    detail:
      'In the brainstem, ventral corresponds approximately to anterior, screen-right in this sagittal view.',
    x: 58,
    y: 70,
    zoom: 1.45,
    vx: 423,
    vy: 360,
    dx: 97,
    dy: 0,
  },
];

export const U01_TOTAL_SPOTTERS_COUNT =
  T1_STANDARD_POSITION_SPOTTERS.length + T2_SAGITTAL_SPOTTERS.length + T3A_NEURAXIS_SPOTTERS.length + 4;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function topicForSession(sessionId?: string): TopicKey {
  if (sessionId === 'ANAT-S01-C01-U01-s2') return 't2';
  if (sessionId === 'ANAT-S01-C01-U01-s3') return 't3a';
  return 't1';
}

interface GeneralAnatomyU01SpotterLabProps {
  unitId: string;
  unitTitle: string;
  sessionId?: string;
  spotterSet: SpotterSet;
}

export function GeneralAnatomyU01SpotterLab({
  unitId,
  unitTitle,
  sessionId,
  spotterSet,
}: GeneralAnatomyU01SpotterLabProps) {
  const { t } = useLanguage();
  const t1Spotters = useTranslatedObject(T1_STANDARD_POSITION_SPOTTERS);
  const t2Spotters = useTranslatedObject(T2_SAGITTAL_SPOTTERS);
  const t3aSpotters = useTranslatedObject(T3A_NEURAXIS_SPOTTERS);
  const [topic, setTopic] = useState<TopicKey>(() => topicForSession(sessionId));

  useEffect(() => {
    setTopic(topicForSession(sessionId));
  }, [sessionId]);

  const [t1Index, setT1Index] = useState(0);
  const [t1Done, setT1Done] = useState<Set<string>>(() => new Set());
  const [t1Revealed, setT1Revealed] = useState(false);

  const [t2Index, setT2Index] = useState(0);
  const [t2Frame, setT2Frame] = useState<0 | 1>(0);
  const [t2Done, setT2Done] = useState<Set<string>>(() => new Set());
  const [t2Revealed, setT2Revealed] = useState(false);

  const [t3aView, setT3aView] = useState<'forebrain' | 'brainstem'>('forebrain');
  const [t3aSelectedId, setT3aSelectedId] = useState<string>('A');
  const [t3aDone, setT3aDone] = useState<Set<string>>(() => new Set());
  const [t3aRevealed, setT3aRevealed] = useState(false);

  const [scale, setScale] = useState<number>(1);
  const [viewX, setViewX] = useState<number>(0);
  const [viewY, setViewY] = useState<number>(0);
  const [t3aFocus, setT3aFocus] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  function panToItemAtScale(item: SpotterItem, targetScale: number, maxX = 38, maxY = 33) {
    if (targetScale <= 1) {
      setViewX(0);
      setViewY(0);
      return;
    }
    setViewX(clamp((50 - item.x) * (targetScale - 1), -maxX, maxX));
    setViewY(clamp((50 - item.y) * (targetScale - 1), -maxY, maxY));
  }

  function resetView() {
    setScale(1);
    setViewX(0);
    setViewY(0);
    setT3aFocus({ x: 50, y: 50 });
  }

  function switchTopic(nextTopic: TopicKey) {
    setTopic(nextTopic);
    resetView();
    if (nextTopic === 't1') {
      setT1Revealed(false);
    } else if (nextTopic === 't2') {
      const s = T2_SAGITTAL_SPOTTERS[t2Index];
      setT2Revealed(false);
      setT2Frame((s.imageIndex ?? 0) as 0 | 1);
    } else if (nextTopic === 't3a') {
      const s = T3A_NEURAXIS_SPOTTERS.find((p) => p.id === t3aSelectedId) ?? T3A_NEURAXIS_SPOTTERS[0];
      setT3aRevealed(false);
      setT3aView(s.view ?? 'forebrain');
    }
  }

  // Re-sync initial view when topic changes from sessionId prop
  useEffect(() => {
    switchTopic(topicForSession(sessionId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  function selectT1(idx: number) {
    const nextIdx = (idx + T1_STANDARD_POSITION_SPOTTERS.length) % T1_STANDARD_POSITION_SPOTTERS.length;
    const s = T1_STANDARD_POSITION_SPOTTERS[nextIdx];
    setT1Index(nextIdx);
    setT1Revealed(false);
    panToItemAtScale(s, scale, 38, 33);
  }

  function selectT2(idx: number) {
    const nextIdx = (idx + T2_SAGITTAL_SPOTTERS.length) % T2_SAGITTAL_SPOTTERS.length;
    const s = T2_SAGITTAL_SPOTTERS[nextIdx];
    setT2Index(nextIdx);
    setT2Frame((s.imageIndex ?? 0) as 0 | 1);
    setT2Revealed(false);
    panToItemAtScale(s, scale, 40, 34);
  }

  function selectT3a(id: string) {
    const s = T3A_NEURAXIS_SPOTTERS.find((p) => p.id === id) ?? T3A_NEURAXIS_SPOTTERS[0];
    setT3aSelectedId(s.id);
    if (s.view) setT3aView(s.view);
    setT3aRevealed(false);
    setT3aFocus(scale > 1 ? { x: s.x, y: s.y } : { x: 50, y: 50 });
  }

  function switchT3aView(view: 'forebrain' | 'brainstem') {
    const firstId = view === 'forebrain' ? 'A' : 'E';
    const s = T3A_NEURAXIS_SPOTTERS.find((p) => p.id === firstId) ?? T3A_NEURAXIS_SPOTTERS[0];
    setT3aView(view);
    setT3aSelectedId(s.id);
    setT3aRevealed(false);
    resetView();
  }

  const activeT1 = t1Spotters[t1Index];
  const activeT2 = t2Spotters[t2Index];
  const activeT3a = t3aSpotters.find((p) => p.id === t3aSelectedId) ?? t3aSpotters[0];

  const currentZoomList = topic === 't1' ? activeT1 : topic === 't2' ? activeT2 : activeT3a;
  const currentSetLength =
    topic === 't1'
      ? T1_STANDARD_POSITION_SPOTTERS.length
      : topic === 't2'
        ? T2_SAGITTAL_SPOTTERS.length
        : T3A_NEURAXIS_SPOTTERS.length;
  const currentDoneSet = topic === 't1' ? t1Done : topic === 't2' ? t2Done : t3aDone;

  function adjustZoom(delta: number) {
    const next = clamp(scale + delta, 1, topic === 't3a' ? 3 : 2.7);
    setScale(next);
    if (next <= 1) {
      setViewX(0);
      setViewY(0);
      setT3aFocus({ x: 50, y: 50 });
      return;
    }
    if (topic === 't3a') {
      setT3aFocus({ x: activeT3a.x, y: activeT3a.y });
      return;
    }
    const maxX = topic === 't2' ? 40 : 38;
    const maxY = topic === 't2' ? 34 : 33;
    panToItemAtScale(currentZoomList, next, maxX, maxY);
  }

  function handleFitImage() {
    resetView();
  }

  function handleResetProgress() {
    if (topic === 't1') {
      setT1Done(new Set());
      setT1Revealed(false);
    } else if (topic === 't2') {
      setT2Done(new Set());
      setT2Revealed(false);
    } else if (topic === 't3a') {
      setT3aDone(new Set());
      setT3aRevealed(false);
    }
  }

  function handleRevealToggle() {
    if (topic === 't1') {
      const next = !t1Revealed;
      setT1Revealed(next);
      if (next) setT1Done((prev) => new Set([...prev, activeT1.id]));
    } else if (topic === 't2') {
      const next = !t2Revealed;
      setT2Revealed(next);
      if (next) setT2Done((prev) => new Set([...prev, activeT2.id]));
    } else if (topic === 't3a') {
      const next = !t3aRevealed;
      setT3aRevealed(next);
      if (next) setT3aDone((prev) => new Set([...prev, activeT3a.id]));
    }
  }

  return (
    <div className="embedded-spotter-lab u01-atlas-spotter-lab">
      <div className="embedded-spotter-header">
        <div>
          <span className="eyebrow">{unitId} · {t('OSPE VISUAL ATLAS SPOTTERS')}</span>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px' }}>{t(unitTitle)} — {t('Interactive Spotters')}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            {t('Practice pin-based anatomical recall across Topic 1 (Standard Position), Topic 2 (Sagittal Plane), Topic 3A (Neuraxis), and the OSPE overview plate.')}
          </p>
        </div>

        {topic !== 'overview' && (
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
              {currentDoneSet.size} / {currentSetLength} {t('Explored')}
            </span>
            <button type="button" className="learning-control" onClick={handleFitImage} style={{ fontSize: '12px', padding: '6px 12px' }}>
              {t('Fit image')}
            </button>
            <button type="button" className="learning-control" onClick={handleResetProgress} style={{ fontSize: '12px', padding: '6px 12px' }}>
              {t('Reset progress')}
            </button>
          </div>
        )}
      </div>

      {/* Topic switcher bar */}
      <div className="u01-topic-bar" role="tablist" aria-label="Spotter topic atlases">
        <button
          type="button"
          role="tab"
          aria-selected={topic === 't1'}
          className={`learning-control ${topic === 't1' ? 'primary-action' : ''}`}
          onClick={() => switchTopic('t1')}
        >
          1 · {t('Standard Position (A–F)')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 't2'}
          className={`learning-control ${topic === 't2' ? 'primary-action' : ''}`}
          onClick={() => switchTopic('t2')}
        >
          2 · {t('Sagittal Plane & Axes (A–D)')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 't3a'}
          className={`learning-control ${topic === 't3a' ? 'primary-action' : ''}`}
          onClick={() => switchTopic('t3a')}
        >
          3A · {t('Neuraxis & Flexure (A–H)')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={topic === 'overview'}
          className={`learning-control ${topic === 'overview' ? 'primary-action' : ''}`}
          onClick={() => switchTopic('overview')}
        >
          {t('OSPE Overview Plate (A–D)')}
        </button>
      </div>

      {topic === 'overview' ? (
        <LessonSpotterLab unitId={unitId} unitTitle={unitTitle} spotterSet={spotterSet} />
      ) : (
        <div className="embedded-spotter-grid">
          <section className="embedded-spotter-stage" aria-label="Interactive atlas spotter stage">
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
                  {topic === 't1' && t('Anterior anatomical reference · Choose pin A–F')}
                  {topic === 't2' && t('Sagittal medical atlas · Choose pin A–D')}
                  {topic === 't3a' &&
                    (t3aView === 'forebrain'
                      ? t('Forebrain · Sagittal view (A–D)')
                      : t('Brainstem & spinal cord · Sagittal view (E–H)'))}
                </span>
              </div>

              {topic === 't3a' && (
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className={`u01-subview-btn ${t3aView === 'forebrain' ? 'active' : ''}`}
                    onClick={() => switchT3aView('forebrain')}
                  >
                    {t('Forebrain (A–D)')}
                  </button>
                  <button
                    type="button"
                    className={`u01-subview-btn ${t3aView === 'brainstem' ? 'active' : ''}`}
                    onClick={() => switchT3aView('brainstem')}
                  >
                    {t('Brainstem (E–H)')}
                  </button>
                </div>
              )}
            </div>

            <div className="u01-atlas-viewport">
              <div
                className="u01-atlas-canvas"
                style={
                  (topic === 't3a'
                    ? {
                        transformOrigin: `${t3aFocus.x}% ${t3aFocus.y}%`,
                        transform: `scale(${scale})`,
                        '--u01-scale': scale,
                      }
                    : {
                        transformOrigin: '50% 50%',
                        transform: `translate(${viewX}%, ${viewY}%) scale(${scale})`,
                        '--u01-scale': scale,
                      }) as CSSProperties & { '--u01-scale': number }
                }
              >
                <img
                  src={
                    topic === 't1'
                      ? assetUrl('media/spotter_standard_position.jpg')
                      : topic === 't2'
                        ? t2Frame === 0
                          ? assetUrl('media/spotter_sagittal_neutral.jpg')
                          : assetUrl('media/spotter_sagittal_flexion.jpg')
                        : t3aView === 'forebrain'
                          ? assetUrl('media/spotter_neuraxis_forebrain.jpg')
                          : assetUrl('media/spotter_neuraxis_brainstem.jpg')
                  }
                  alt={
                    topic === 't1'
                      ? 'Frontal anatomical illustration of a standing human figure with palms facing forward'
                      : topic === 't2'
                        ? 'Anatomical figure with translucent sagittal sheet and mediolateral axis'
                        : 'Sagittal anatomical brain image illustrating neuraxis orientation'
                  }
                  draggable={false}
                  style={{ objectFit: topic === 't3a' ? 'contain' : 'fill' }}
                />

                {topic === 't3a' && t3aRevealed && activeT3a.vx !== undefined && (
                  <svg
                    className="u01-arrow-overlay"
                    viewBox="0 0 960 540"
                    preserveAspectRatio="xMidYMid meet"
                    aria-hidden="true"
                  >
                    <defs>
                      <marker
                        id="u01-arrowHead"
                        viewBox="0 0 10 10"
                        refX="8"
                        refY="5"
                        markerWidth="5"
                        markerHeight="5"
                        orient="auto-start-reverse"
                      >
                        <path d="M0 0 L10 5 L0 10 Z" fill="#ffdd86" />
                      </marker>
                    </defs>
                    <line
                      className="u01-arrow-line"
                      x1={activeT3a.vx}
                      y1={activeT3a.vy}
                      x2={activeT3a.vx + (activeT3a.dx ?? 0)}
                      y2={(activeT3a.vy ?? 0) + (activeT3a.dy ?? 0)}
                      markerEnd="url(#u01-arrowHead)"
                    />
                    <text
                      className="u01-arrow-text"
                      x={clamp(
                        activeT3a.vx +
                          (activeT3a.dx ?? 0) +
                          ((activeT3a.dx ?? 0) > 0 ? 10 : (activeT3a.dx ?? 0) < 0 ? -10 : 0),
                        55,
                        905,
                      )}
                      y={clamp((activeT3a.vy ?? 0) + (activeT3a.dy ?? 0) - 13, 22, 512)}
                      textAnchor="middle"
                    >
                      {activeT3a.title.split('—')[1]?.trim().toUpperCase()}
                    </text>
                  </svg>
                )}

                <div className="u01-pin-layer">
                  {(topic === 't1'
                    ? T1_STANDARD_POSITION_SPOTTERS
                    : topic === 't2'
                      ? T2_SAGITTAL_SPOTTERS
                      : T3A_NEURAXIS_SPOTTERS.filter((p) => p.view === t3aView)
                  ).map((spot, idx) => {
                    const isSelected =
                      topic === 't1'
                        ? t1Index === idx
                        : topic === 't2'
                          ? t2Index === idx
                          : t3aSelectedId === spot.id;
                    const isDone = currentDoneSet.has(spot.id);
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        aria-label={`Select Spotter Pin ${spot.id}`}
                        aria-pressed={isSelected}
                        className={`u01-pin ${isSelected ? 'active' : ''} ${isDone ? 'done' : ''}`}
                        style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                        onClick={() => {
                          if (topic === 't1') selectT1(idx);
                          else if (topic === 't2') selectT2(idx);
                          else selectT3a(spot.id);
                        }}
                      >
                        {spot.id}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {topic === 't2' && (
              <div className="embedded-spotter-stage-bar" style={{ justifyContent: 'flex-start', gap: '8px' }}>
                <span style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                  {t('Reference frame:')}
                </span>
                <button
                  type="button"
                  aria-pressed={t2Frame === 0}
                  className={`u01-subview-btn ${t2Frame === 0 ? 'active' : ''}`}
                  onClick={() => setT2Frame(0)}
                >
                  {t('Plane and axis')}
                </button>
                <button
                  type="button"
                  aria-pressed={t2Frame === 1}
                  className={`u01-subview-btn ${t2Frame === 1 ? 'active' : ''}`}
                  onClick={() => setT2Frame(1)}
                >
                  {t('Shoulder flexion')}
                </button>
              </div>
            )}

            <div className="embedded-spotter-stage-bar">
              <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>
                {topic === 't1' && t('Frontal view · Patient’s right appears at viewer’s left')}
                {topic === 't2' &&
                  (t2Frame === 0 ? t('Neutral sagittal-plane reference') : t('Shoulder flexion reference'))}
                {topic === 't3a' && t('Lateral brain reference · Subject faces screen right')}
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
                {scale > 1 && (
                  <button type="button" className="u01-subview-btn" onClick={handleFitImage}>
                    {t('Reset view')}
                  </button>
                )}
              </div>
            </div>
          </section>

          <aside className="embedded-spotter-detail" aria-label="Spotter active recall details">
            <div className="spotter-pin-pills">
              {(topic === 't1'
                ? T1_STANDARD_POSITION_SPOTTERS
                : topic === 't2'
                  ? T2_SAGITTAL_SPOTTERS
                  : T3A_NEURAXIS_SPOTTERS
              ).map((spot, idx) => {
                const isSelected =
                  topic === 't1'
                    ? t1Index === idx
                    : topic === 't2'
                      ? t2Index === idx
                      : t3aSelectedId === spot.id;
                const isDone = currentDoneSet.has(spot.id);
                return (
                  <button
                    key={spot.id}
                    type="button"
                    className={`spotter-pin-pill ${isSelected ? 'selected' : ''} ${isDone ? 'seen' : ''}`}
                    onClick={() => {
                      if (topic === 't1') selectT1(idx);
                      else if (topic === 't2') selectT2(idx);
                      else selectT3a(spot.id);
                    }}
                  >
                    {spot.id}
                  </button>
                );
              })}
            </div>

            <div className="eyebrow">
              {t('Spotter Pin')} {currentZoomList.id}
              {topic === 't3a' ? ` · ${currentZoomList.title}` : ''}
            </div>
            <h3 style={{ margin: '6px 0 10px', fontSize: '19px' }}>
              {topic === 't1' && t('Identify the highlighted feature')}
              {topic === 't2' && t('Identify the highlighted concept')}
              {topic === 't3a' && currentZoomList.title}
            </h3>

            <p style={{ margin: '0 0 14px', lineHeight: 1.6, fontSize: '14.5px' }}>{currentZoomList.q}</p>

            <button
              type="button"
              className="primary-action learning-control"
              style={{ width: '100%', padding: '11px 14px', fontWeight: 750 }}
              onClick={handleRevealToggle}
            >
              {(topic === 't1' ? t1Revealed : topic === 't2' ? t2Revealed : t3aRevealed)
                ? t('Hide Answer')
                : t('Reveal Answer')}
            </button>

            {(topic === 't1' ? t1Revealed : topic === 't2' ? t2Revealed : t3aRevealed) && (
              <div className="u01-answer-box">
                <strong>{currentZoomList.answer}</strong>
                <p>{currentZoomList.detail}</p>
              </div>
            )}

            {topic === 't1' && activeT1.hint && (
              <div className="u01-concept-note">
                <strong>{t('Remember')}</strong>
                <p>{activeT1.hint}</p>
              </div>
            )}
            {topic === 't2' && (
              <div className="u01-concept-note">
                <strong>{t('Remember')}</strong>
                <p>{t('Movement happens within a plane and rotates around a perpendicular axis.')}</p>
              </div>
            )}
            {topic === 't3a' && (
              <div className="u01-concept-note">
                <strong>{t('High-yield neuraxis rule')}</strong>
                <p>{t('Directional terminology bends at the cephalic flexure (subject faces screen right):')}</p>
                <ul>
                  <li>
                    <strong>{t('Forebrain:')}</strong> {t('rostral → front; caudal → back; dorsal → superior; ventral → inferior.')}
                  </li>
                  <li>
                    <strong>{t('Brainstem:')}</strong> {t('rostral → superior; caudal → inferior; dorsal → posterior; ventral → anterior.')}
                  </li>
                </ul>
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '14px' }}>
              <button
                type="button"
                className="learning-control"
                style={{ flex: 1 }}
                onClick={() => {
                  if (topic === 't1') selectT1(t1Index - 1);
                  else if (topic === 't2') selectT2(t2Index - 1);
                  else {
                    const idx = T3A_NEURAXIS_SPOTTERS.findIndex((p) => p.id === t3aSelectedId);
                    selectT3a(T3A_NEURAXIS_SPOTTERS[(idx + 7) % 8].id);
                  }
                }}
              >
                ← {t('Previous')}
              </button>
              <button
                type="button"
                className="learning-control"
                style={{ flex: 1 }}
                onClick={() => {
                  if (topic === 't1') selectT1(t1Index + 1);
                  else if (topic === 't2') selectT2(t2Index + 1);
                  else {
                    const idx = T3A_NEURAXIS_SPOTTERS.findIndex((p) => p.id === t3aSelectedId);
                    selectT3a(T3A_NEURAXIS_SPOTTERS[(idx + 1) % 8].id);
                  }
                }}
              >
                {t('Next')} →
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
