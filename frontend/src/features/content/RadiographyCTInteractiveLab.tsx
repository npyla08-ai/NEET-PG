import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { radiographyStations, RADIOGRAPHY_CT_MEDIA, type RadiographyStation } from './RadiographyCTSpotterLab';
import { LandmarkLabels } from './LandmarkLabels';

export const radiographyClips = [
  {
    id: 'projection', title: 'PA vs AP mechanism', file: '01_ap_vs_pa_projection.mp4',
    region: 'Lateral projection geometry', objective: 'Explain the apparent cardiac enlargement in AP imaging without a change in actual heart size.',
    phases: [
      { start: 0, title: 'PA · posterior to anterior', detail: 'The source is behind the patient and the detector lies in front of the chest. The heart is near the detector, so the projected cardiac footprint is relatively small.' },
      { start: 4, title: 'AP · anterior to posterior', detail: 'The source is in front and the detector behind the patient. The heart is farther from the detector; the red illustrative projected footprint is larger. The anatomical heart is unchanged.' },
    ],
    related: ['pa', 'ap'],
    caution: 'Simplified illustrative beam geometry and colored projected footprint, not a measured cardiothoracic ratio or a clinical radiograph.',
    quiz: { question: 'Why can the AP cardiac silhouette look enlarged despite a normal heart?', options: ['The heart actually grows during exposure', 'Greater heart-to-detector distance increases geometric magnification', 'Air absorbs more X-rays than bone'], correct: 1, detail: 'The increased heart-to-detector distance increases magnification; source-to-detector distance also affects projection size.' },
  },
  {
    id: 'acquisition', title: 'CT scan & axial viewing', file: '02_ct_acquisition.mp4',
    region: 'CT gantry and upper abdomen', objective: 'Follow rotating X-ray acquisition and interpret the resulting axial image from feet toward head.',
    phases: [
      { start: 0, title: 'Position the patient', detail: 'The patient lies supine on the examination table with the stationary gantry housing around the body.' },
      { start: 2, title: 'Rotating source and detector', detail: 'A physical X-ray tube and opposing curved detector array rotate together around the body in the schematic cutaway. Multiple angular measurements are used to reconstruct the slice.' },
      { start: 5.5, title: 'Read the axial slice', detail: 'View from the feet toward the head: patient right is on screen left, and anterior is at the top. Identify the liver, spleen and posterior vertebral body.' },
    ],
    related: ['axial', 'hu'],
    caution: 'Simplified slow-motion acquisition schematic; rotation speed is illustrative. The final simulated abdominal slice resembles a contrast-enhanced CT and is not a calibrated HU reference.',
    quiz: { question: 'On the displayed axial abdominal slice, where is the patient’s right?', options: ['Viewer right', 'At the top', 'Viewer left'], correct: 2, detail: 'The standard radiological display is viewed from the feet: the patient’s right side appears on the viewer’s left.' },
  },
];
type Clip = typeof radiographyClips[number];
type View = { id: string; title: string; clip: Clip } | { id: string; title: string; station: RadiographyStation };
const imageView = (index: number): View => ({ id: radiographyStations[index].id, title: radiographyStations[index].title, station: radiographyStations[index] });
const views: View[] = [
  imageView(0), { id: radiographyClips[0].id, title: radiographyClips[0].title, clip: radiographyClips[0] },
  imageView(1), imageView(2), { id: radiographyClips[1].id, title: radiographyClips[1].title, clip: radiographyClips[1] },
  imageView(3), imageView(4), imageView(5), imageView(6), imageView(7),
];
const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

export function RadiographyCTInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [viewIndex, setViewIndex] = useState(0);
  const view = views[viewIndex];
  function openView(id: string) {
    const index = views.findIndex(item => item.id === id);
    if (index !== -1) setViewIndex(index);
  }
  return (
    <section className="sp-lab-card radiography-ct-lab" aria-label="Radiography and CT interactive video lab">
      <header className="sp-lab-header">
        <div>
          <span className="callout-eyebrow">Interactive video lab</span>
          <h3>Radiographic densities, projection and CT orientation</h3>
          <p className="muted">Each view opens at 1.0×. Play the corrected videos, compare the radiographs and select landmarks for guided study.</p>
        </div>
        <span className="jm-status-chip warn">Teaching illustrations · pending faculty review</span>
      </header>
      <div className="jm-lesson-strip" role="tablist" aria-label="Radiography and CT study views">
        {views.map((item, index) => (
          <button type="button" role="tab" aria-selected={viewIndex === index} key={item.id}
            className={'sp-term-btn jm-lesson-tab' + (viewIndex === index ? ' active' : '')}
            onClick={() => setViewIndex(index)}>{item.title}{'clip' in item ? ' · Video' : ''}</button>
        ))}
      </div>
      {'clip' in view ? <VideoStudy key={view.id} clip={view.clip} onOpenView={openView} /> :
        <ImageStudy key={view.id} station={view.station} />}
      <button className="learning-control" type="button" onClick={onSpotters}>Practise Session 1 visual spotters</button>
    </section>
  );
}

function ImageStudy({ station }: { station: RadiographyStation }) {
  const [index, setIndex] = useState(0);
  const [scale, setScale] = useState(1);
  const [labels, setLabels] = useState(true);
  const [tour, setTour] = useState(false);
  const target = station.targets[index];
  const effectiveLabels = labels && scale <= 1.01;
  useEffect(() => {
    if (!tour) return;
    const next = window.setTimeout(() => {
      if (index === station.targets.length - 1) setTour(false);
      else setIndex(index + 1);
    }, 3200);
    return () => window.clearTimeout(next);
  }, [tour, index, station.targets.length]);
  function selectLandmark(i: number) {
    setTour(false); setIndex(i); setScale(1); setLabels(true);
  }

  return (
    <div className="sp-lab-layout">
      <div className="sp-lab-stage-panel">
        <div className="sp-lab-panel-head"><b>{station.title}</b><small>{station.subtitle}</small></div>
        <div className="sp-vid">
          <div className="sp-video-frame" style={{ transform: `scale(${scale})`, transformOrigin: scale <= 1 ? '50% 50%' : `${target.x}% ${target.y}%` }}>
            <img className="nx-svg-overlay" src={assetUrl(RADIOGRAPHY_CT_MEDIA + station.imageFile)} alt={station.subtitle} style={{ objectFit: 'contain' }} />
          </div>
          {effectiveLabels && <LandmarkLabels targets={station.targets} selected={target} />}
        </div>
        <div className="sp-tools">
          <div className="sp-actions">
            <button className="sp-smallbtn primary" type="button" onClick={() => { if (!tour) { setIndex(0); setScale(1); setLabels(true); } setTour(!tour); }}>{tour ? 'Stop tour' : 'Play landmark tour'}</button>
            <button className="sp-smallbtn" type="button" disabled={index === 0} onClick={() => selectLandmark(index - 1)}>Previous</button>
            <button className="sp-smallbtn" type="button" disabled={index === station.targets.length - 1} onClick={() => selectLandmark(index + 1)}>Next</button>
            <button className="sp-smallbtn" type="button" aria-pressed={labels} onClick={() => { setTour(false); setLabels(!labels); }}>Labels: {labels ? 'On' : 'Off'}</button>
            <button className="sp-smallbtn" type="button" aria-pressed={scale > 1.01} onClick={() => { setTour(false); setScale(scale > 1.01 ? 1 : 1.3); }}>Focus: {scale > 1.01 ? 'On' : 'Off'}</button>
          </div>
          <div className="sp-zoom-row">
            <label>Manual zoom <input type="range" min="1" max="2" step=".1" value={scale} onChange={event => { setTour(false); setScale(Number(event.target.value)); }} /></label>
            <span className="sp-zoom-value">{scale.toFixed(1)}×</span>
          </div>
          <div className="sp-explain" aria-live="polite">
            <strong>{target.pin} · {target.options[target.correct]}</strong><p>{target.detail}</p>
          </div>
        </div>
        <div className="sp-stage-note">The pin marks the structure, and its name is connected to it by a callout. Select a landmark or play the tour. Labels hide above 1.0× to keep marker alignment.</div>
      </div>
      <aside className="sp-lab-side">
        <h4>{station.title}</h4>
        <div className="jm-side-block"><h4>Learning objective</h4><p>{station.objective}</p></div>
        <div className="jm-side-block"><h4>Study landmarks</h4>
          <div className="jm-muscles-list">
            {station.targets.map((item, i) => <div className="jm-muscle-item" key={item.pin}>
              <button type="button" className={'sp-smallbtn' + (i === index ? ' primary' : '')} aria-pressed={i === index}
                onClick={() => selectLandmark(i)}>{item.pin} · {item.options[item.correct]}</button>
            </div>)}
          </div>
        </div>
        <div className="jm-caveat">{station.caution}</div>
      </aside>
    </div>
  );
}

function VideoStudy({ clip, onOpenView }: { clip: Clip; onOpenView: (id: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(8);
  const [playing, setPlaying] = useState(false);
  const [labels, setLabels] = useState(true);
  const [scale, setScale] = useState(1);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<number>();
  const effectiveLabels = labels && scale <= 1.01;
  const phase = [...clip.phases].reverse().find(item => time >= item.start) ?? clip.phases[0];
  function seek(next: number) {
    const v = video.current;
    if (!v || v.readyState === 0) return;
    const position = Math.max(0, Math.min(duration, next));
    v.currentTime = position;
    setTime(position);
  }
  function play() {
    video.current?.play().catch(() => setError('Playback could not start. Try Play again or use the still images.'));
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (stage.current?.requestFullscreen) await stage.current.requestFullscreen();
      else setError('Fullscreen is unavailable in this browser.');
    } catch { setError('Fullscreen is unavailable in this browser.'); }
  }
  return (
    <>
      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel" ref={stage}>
          <div className="sp-lab-panel-head"><b>{clip.title}</b><small>{clip.region}</small></div>
          <div className="sp-vid">
            <div className="sp-video-frame" style={{ transform: `scale(${scale})`, transformOrigin: '50% 50%' }}>
              <video ref={video} src={assetUrl(RADIOGRAPHY_CT_MEDIA + clip.file)} aria-label={clip.title + ' animation'}
                playsInline loop muted preload="metadata" onPlay={() => { setPlaying(true); setError(''); }} onPause={() => setPlaying(false)}
                onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
                onLoadedMetadata={event => setDuration(event.currentTarget.duration)}
                onError={() => setError('Video unavailable; open the related study images instead.')} />
            </div>
            {effectiveLabels && <svg className="nx-svg-overlay" viewBox="0 0 480 270" aria-hidden="true">
              <rect className="jm-callout-box" x="12" y="8" width="225" height="19" rx="4"/>
              <text className="jm-callout-text" x="20" y="20">{phase.title}</text>
            </svg>}
          </div>
          <div className="sp-tools">
            <div className="sp-actions">
              <button className="sp-smallbtn primary" type="button" onClick={() => playing ? video.current?.pause() : play()}>{playing ? 'Pause' : 'Play'}</button>
              <button className="sp-smallbtn" type="button" onClick={() => { seek(0); play(); }}>Restart</button>
              <button className="sp-smallbtn" type="button" onClick={() => seek(time - 2)}>−2s</button>
              <button className="sp-smallbtn" type="button" onClick={() => seek(time + 2)}>+2s</button>
              <button className="sp-smallbtn" type="button" aria-pressed={scale > 1.01} onClick={() => setScale(scale > 1.01 ? 1 : 1.3)}>Focus: {scale > 1.01 ? 'On' : 'Off'}</button>
              <button className="sp-smallbtn" type="button" aria-pressed={labels} onClick={() => setLabels(!labels)}>Labels: {labels ? 'On' : 'Off'}</button>
              <button className="sp-smallbtn" type="button" onClick={fullscreen}>Fullscreen</button>
              <label className="sp-speed-label">Speed <select defaultValue="1" onChange={e => { if (video.current) video.current.playbackRate = Number(e.target.value); }}>
                {[.5, .75, 1, 1.25, 1.5].map(rate => <option value={rate} key={rate}>{rate}×</option>)}
              </select></label>
              <span className="sp-time">{clock(time)} / {clock(duration)}</span>
            </div>
            <div className="sp-zoom-row"><label>Timeline <input type="range" min="0" max={duration} step=".05" value={time} onChange={e => seek(Number(e.target.value))} /></label></div>
            <div className="sp-zoom-row"><label>Manual zoom <input type="range" min="1" max="2" step=".1" value={scale} onChange={e => setScale(Number(e.target.value))} /></label><span className="sp-zoom-value">{scale.toFixed(1)}×</span></div>
          </div>
          <div className="sp-stage-note" role="status">{error || 'The phase label follows the timeline; labels hide when zoomed above 1.0×.'}</div>
        </div>
        <aside className="sp-lab-side">
          <div className="sp-explain" aria-live="polite"><strong>{phase.title}</strong><p>{phase.detail}</p></div>
          <div className="jm-side-block"><h4>Learning objective</h4><p>{clip.objective}</p></div>
          <div className="jm-side-block"><h4>Jump to phase</h4><div className="jm-muscles-list">
            {clip.phases.map(item => <div className="jm-muscle-item" key={item.start}>
              <button type="button" className={'sp-smallbtn' + (item === phase ? ' primary' : '')} aria-pressed={item === phase}
                onClick={() => { video.current?.pause(); seek(item.start + .1); setScale(1); }}>{item.title}</button>
            </div>)}
          </div></div>
          <div className="jm-side-block"><h4>Compare study images</h4><div className="jm-muscles-list">
            {clip.related.map(id => <div className="jm-muscle-item" key={id}>
              <button type="button" className="sp-smallbtn" onClick={() => onOpenView(id)}>{radiographyStations.find(item => item.id === id)?.title}</button>
            </div>)}
          </div></div>
          <div className="jm-caveat">{clip.caution}</div>
        </aside>
      </div>
      <div className="sp-quiz-box">
        <h4>Quick self-check</h4><p>{clip.quiz.question}</p>
        <div className="sp-quiz-choices">{clip.quiz.options.map((option, index) =>
          <button type="button" key={option} disabled={chosen !== undefined} onClick={() => setChosen(index)}
            className={chosen === undefined ? '' : index === clip.quiz.correct ? 'correct' : index === chosen ? 'wrong' : ''}>{option}</button>)}</div>
        {chosen !== undefined && <p className="sp-quiz-feedback" aria-live="polite">{chosen === clip.quiz.correct ? 'Correct. ' : 'Review the answer. '}{clip.quiz.detail}</p>}
      </div>
    </>
  );
}
