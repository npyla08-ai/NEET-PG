import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import stations from './abdominalLevelsSpotters.json';
import { LandmarkLabels } from './LandmarkLabels';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

// Each encoded section lasts 81 frames at 18 fps.
const seconds = 4.5;
const motionNotes: Record<string, string> = {
  Vein: 'The moving teal dot traces blood flow from the left kidney through the left renal vein to the inferior vena cava (IVC). Follow it from screen right to left.',
  Narrowing: 'The moving dot disappears in this comparison. The teal ring marks where the left renal vein narrows between the SMA and aorta. The image does not show whether blood flow has stopped.',
  D3: 'The moving teal dot traces the path of intestinal contents through the third part of the duodenum, from screen left to right. The ring marks the bowel segment.',
};
const clips = [
  { title: 'L1–L3 · Upper abdomen', file: '01_upper', sections: stations.slice(0, 3),
    objective: 'Use the aorta and vertebral body to orient the kidneys and duodenum.' },
  { title: 'L4–S3 · Pelvic inlet', file: '02_pelvis', sections: stations.slice(3, 8),
    objective: 'Compare the arterial split at L4 with venous union at L5, then follow the sacral canal.' },
  { title: 'Aortomesenteric crossings', file: '03_crossings', sections: stations.slice(8),
    objective: 'Distinguish the left renal vein from the horizontal duodenum where each crosses the aorta.' },
];

function clock(time: number) {
  return '0:' + String(Math.floor(time)).padStart(2, '0');
}

export function AbdominalLevelsInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [index, setIndex] = useState(0);
  const { t } = useLanguage();
  const translatedClips = useTranslatedObject(clips);
  return (
    <section className="sp-lab-card abdominal-levels" aria-label="Abdominal and pelvic interactive lab">
      <header className="sp-lab-header">
        <div>
          <span className="callout-eyebrow">{t('Interactive video lab')}</span>
          <h3>{t('Axial anatomy from L1 to S3')}</h3>
          <p className="muted">{t('Each clip opens at 1.0×. The patient’s right is on your left. Choose a name below the image to pause and study its location.')}</p>
        </div>
        <span className="jm-status-chip warn">{t('Illustrations · pending review')}</span>
      </header>
      <div className="jm-lesson-strip" role="tablist" aria-label="Section sequences">
        {translatedClips.map(({ title }, i) => (
          <button key={clips[i].file} type="button" role="tab" aria-selected={i === index}
            className={'sp-term-btn jm-lesson-tab' + (i === index ? ' active' : '')}
            onClick={() => setIndex(i)}>{title}</button>
        ))}
      </div>
      <SectionPlayer key={index} clip={clips[index]} />
      <button className="learning-control" type="button" onClick={onSpotters}>{t('Practise Session 2 spotters · Abdomen & pelvis')}</button>
    </section>
  );
}

function SectionPlayer({ clip }: { clip: typeof clips[number] }) {
  const { t } = useLanguage();
  const translatedClip = useTranslatedObject(clip);
  const translatedMotionNotes = useTranslatedObject(motionNotes);
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [autoPause, setAutoPause] = useState(true);
  const [reading, setReading] = useState(false);
  const sectionEnd = useRef(seconds);
  const [speed, setSpeed] = useState(1);
  const [scale, setScale] = useState(1);
  const [labels, setLabels] = useState(true);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<number>();
  const [studyPin, setStudyPin] = useState<string>();
  const duration = seconds * clip.sections.length;
  const phase = Math.min(Math.floor(time / seconds), clip.sections.length - 1);
  const rawSection = clip.sections[phase];
  const section = translatedClip.sections[phase];
  const lastSection = phase === clip.sections.length - 1;
  const rawSelected = rawSection.targets.find(item => item.pin === studyPin);
  const selected = section.targets.find(item => item.pin === studyPin);
  const target = selected ?? section.targets[rawSection.primaryTarget];
  const rawTarget = rawSelected ?? rawSection.targets[rawSection.primaryTarget];
  const x = rawSelected ? rawTarget.x : 16 + rawTarget.x * 0.84;
  const y = rawSelected ? rawTarget.y : 8 + rawTarget.y * 0.84;
  const showLabels = labels && scale <= 1.01;
  const quizSection = translatedClip.sections[translatedClip.sections.length - 1];
  const quiz = quizSection.relation;

  function seek(value: number) {
    setStudyPin(undefined);
    setReading(false);
    const next = Math.max(0, Math.min(duration, value));
    sectionEnd.current = Math.min(duration, (Math.floor(next / seconds) + 1) * seconds);
    if (video.current) video.current.currentTime = next;
    setTime(next);
  }

  useEffect(() => {
    const player = video.current;
    if (!autoPause || !playing || !player) return;
    // Poll while playing because timeupdate alone can miss the last frame before a cut.
    let frame: number;
    function checkBoundary() {
      if (!player || player.paused) return;
      const hold = sectionEnd.current - 1 / 18;
      if (player.currentTime >= hold) {
        player.pause();
        player.currentTime = hold;
        setTime(hold);
        setReading(true);
      } else {
        frame = requestAnimationFrame(checkBoundary);
      }
    }
    frame = requestAnimationFrame(checkBoundary);
    return () => cancelAnimationFrame(frame);
  }, [autoPause, playing]);

  function play() {
    setStudyPin(undefined);
    video.current?.play().catch(() => setError('Playback unavailable. Try another browser or select a section below.'));
  }

  return (
    <>
      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel">
          <div className="sp-lab-panel-head"><b>{section.level} · {section.title}</b><small>{t('Axial view')}</small></div>
          <div className="sp-vid" ref={stage}>
            <div className="sp-video-frame" style={{ transform: `scale(${scale})`, transformOrigin: scale <= 1 ? '50% 50%' : `${x}% ${y}%` }}>
              <video ref={video} playsInline loop={!autoPause} muted preload="metadata" aria-label={clip.title}
                src={assetUrl('media/abdominal_levels/' + clip.file + '.mp4')}
                onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
                onEnded={() => setReading(true)}
                onPlay={() => { setPlaying(true); setError(''); }} onPause={() => setPlaying(false)}
                onError={() => setError('Video unavailable. Use the visual spotters to review the sections.')} />
              {selected && <img className="nx-svg-overlay" src={assetUrl('media/abdominal_levels/' + rawSection.imageFile)}
                alt={section.level + ' · ' + selected.options[selected.correct]} />}
            </div>
            {showLabels && (selected || phase === 0 || time - phase * seconds >= 0.5) && (
              <LandmarkLabels targets={section.targets} selected={selected} spineInset={!selected} />
            )}
          </div>
          {!selected && translatedMotionNotes[rawSection.id] && (
            <div className="sp-stage-note" role="status">
              <strong>{t('What to watch')}</strong>
              <p>{translatedMotionNotes[rawSection.id]}</p>
            </div>
          )}
          <div className="sp-tools">
            <div className="sp-actions" role="group" aria-label="Study each landmark">
              {section.targets.map(item => (
                <button type="button" key={item.pin} aria-pressed={selected === item}
                  className={'sp-smallbtn' + (selected === item ? ' primary' : '')}
                  onClick={() => {
                    video.current?.pause();
                    if (phase > 0 && time - phase * seconds < 0.5) seek(phase * seconds + 0.75);
                    setScale(1);
                    setLabels(true);
                    setStudyPin(selected === item ? undefined : item.pin);
                  }}>
                  {item.pin} · {item.options[item.correct]}
                </button>
              ))}
            </div>
            <div className="sp-explain" aria-live="polite">
              <strong>{target.pin} · {target.options[target.correct]}</strong>
              <p>{target.detail}</p>
            </div>
          </div>
          <div className="sp-tools">
            <div className="sp-actions">
              <button type="button" className="sp-smallbtn primary" onClick={() => {
                if (playing) return video.current?.pause();
                if (reading) seek(lastSection ? 0 : (phase + 1) * seconds);
                play();
              }}>{playing ? `❚❚ ${t('Pause')}` : reading ? (lastSection ? `↺ ${t('Replay clip')}` : `▶ ${t('Next section')}`) : `▶ ${t('Play')}`}</button>
              <button type="button" className="sp-smallbtn" onClick={() => { seek(phase * seconds); play(); }}>{t('Replay section')}</button>
              <button type="button" className="sp-smallbtn" aria-pressed={autoPause} onClick={() => {
                sectionEnd.current = (phase + 1) * seconds;
                setAutoPause(!autoPause);
              }}>{t('Auto-pause')}: {autoPause ? t('On') : t('Off')}</button>
              <button type="button" className="sp-smallbtn" onClick={() => { seek(0); play(); }}>↺ {t('Restart')}</button>
              <button type="button" className="sp-smallbtn" onClick={() => seek(time - 2)}>−2s</button>
              <button type="button" className="sp-smallbtn" onClick={() => seek(time + 2)}>+2s</button>
              <button type="button" className="sp-smallbtn" aria-pressed={scale > 1} onClick={() => setScale(scale > 1 ? 1 : 1.3)}>{t('Focus')}: {scale > 1 ? t('On') : t('Off')}</button>
              <button type="button" className="sp-smallbtn" aria-pressed={showLabels} disabled={scale > 1} onClick={() => setLabels(!labels)}>{t('Labels')}: {showLabels ? t('On') : t('Off')}</button>
              <button type="button" className="sp-smallbtn" onClick={() => {
                if (stage.current?.requestFullscreen) stage.current.requestFullscreen().catch(() => setError('Fullscreen unavailable.'));
                else setError('Fullscreen unavailable.');
              }}>{t('Fullscreen')}</button>
              <label className="sp-speed-label">{t('Speed')}
                <select value={speed} onChange={e => {
                  const rate = Number(e.target.value);
                  setSpeed(rate);
                  if (video.current) video.current.playbackRate = rate;
                }}>
                  {[0.5, 0.75, 1, 1.25, 1.5].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select>
              </label>
              <span className="sp-time">{clock(time)} / {clock(duration)}</span>
            </div>
            <div className="sp-zoom-row">
              <label htmlFor="axial-time">{t('Timeline')}</label>
              <input id="axial-time" type="range" min={0} max={duration} step={0.05} value={time} onChange={e => seek(Number(e.target.value))} />
            </div>
            <div className="sp-zoom-row">
              <label htmlFor="axial-zoom">{t('Manual zoom')}</label>
              <input id="axial-zoom" type="range" min={1} max={2} step={0.1} value={scale} onChange={e => setScale(Number(e.target.value))} />
              <span className="sp-zoom-value">{scale.toFixed(1)}×</span>
            </div>
          </div>
          <div className="sp-stage-note" role="status">{error ? t(error) : (scale > 1 ? t('Return to 1.0× to see labels.') : selected ? t('Select the same name again to see all three labels.') : reading ? t('Paused for reading. Review the landmarks or replay this section.') : autoPause ? t('Each section pauses so you can read at your own pace.') : t('Continuous playback repeats the whole clip.'))}</div>
        </div>
        <aside className="sp-lab-side">
          <div className="sp-explain" aria-live="polite">
            <strong>{section.level} · {section.title}</strong>
            <p>{section.explanation}</p>
          </div>
          <div className="jm-side-block"><h4>{t('Learning objective')}</h4><p>{translatedClip.objective}</p></div>
          <div className="jm-side-block">
            <h4>{t('Pause at a section')}</h4>
            <div className="jm-muscles-list">
              {translatedClip.sections.map((item, i) => (
                <div className="jm-muscle-item" key={clip.sections[i].id}>
                  <button type="button" className={'sp-smallbtn' + (i === phase ? ' primary' : '')} aria-pressed={phase === i}
                    onClick={() => { video.current?.pause(); seek(i * seconds + 0.75); setScale(1); }}>{item.level} · {item.title}</button>
                </div>
              ))}
            </div>
          </div>
          <div className="jm-caveat">{t('These drawings show typical relationships. Vertebral levels vary, and the pelvic outlines are schematic.')}</div>
        </aside>
      </div>
      <div className="sp-quiz-box">
        <h4>{t('Quick self-check')}</h4>
        <div className="sp-quiz-q"><b>{quiz.question}</b>
          <div className="sp-quiz-choices">
            {quiz.options.map((option, i) => (
              <button type="button" key={`${clip.file}-q-${i}`} onClick={() => setAnswer(i)}
                className={answer === undefined ? '' : i === quiz.answer ? 'correct' : i === answer ? 'wrong' : ''}>{option}</button>
            ))}
          </div>
          {answer !== undefined && <p className="sp-quiz-feedback" aria-live="polite">{t(answer === quiz.answer ? 'Correct.' : 'Review the section.')} {quizSection.explanation}</p>}
        </div>
      </div>
    </>
  );
}
