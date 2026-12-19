import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import stations from './diaphragmSpotters.json';
import type clinical from './clinicalTrianglesSpotters.json';import { LandmarkLabels } from './LandmarkLabels';

type Station = typeof stations[number] | typeof clinical[number];

type MediaFolder = 'diaphragm' | 'clinical_triangles';

export function CrossingPlayer({ index, onSelect, study = false }: { study?: boolean; index: number; onSelect: (index: number) => void }) {
  return (
    <section className="sp-lab-card" aria-label="Diaphragm interactive video lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow">Interactive video lab</span>
          <h3>Follow the diaphragmatic crossings</h3>
          <p className="muted">Each clip opens at normal size (1.0&times;). {study ? 'Play the torso animation and compare it with the fixed study image. Select a name to locate it on the image.' : 'Follow the slice plane and use Focus to inspect the torso.'}</p>
        </div>
        <span className="jm-status-chip warn">Teaching model</span>
      </div>
      <div className="jm-lesson-strip" role="tablist" aria-label="Crossing clips">
        {stations.map((station, i) => (
          <button className="sp-term-btn jm-lesson-tab" key={station.id} type="button" role="tab"
            aria-selected={i === index} onClick={() => onSelect(i)}><strong>{station.tab}</strong></button>
        ))}
      </div>
      <Clip key={stations[index].id} station={stations[index]} study={study} />
    </section>
  );
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

export function CrossingImage({ station, folder, onInspect }: { station: Station; folder: MediaFolder; onInspect?: () => void }) {
  const [tour, setTour] = useState(false);
  const [pin, setPin] = useState<string>();
  const [scale, setScale] = useState(1);
  const [labels, setLabels] = useState(true);
  const guided = !station.clipFile;
  useEffect(() => {
    if (!tour) return;
    const timer = window.setTimeout(() => {
      const next = station.targets[station.targets.findIndex(item => item.pin === pin) + 1];
      if (next) setPin(next.pin);
      else setTour(false);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [tour, pin, station]);

  const selected = station.targets.find(item => item.pin === pin);
  const target = selected ?? station.targets[station.primaryTarget];
  const showLabels = labels && scale <= 1.01;

  return (
    <section className="sp-lab-stage-panel" aria-label="Study image">
      <div className="sp-lab-panel-head"><b>Study image · {station.level}</b><small>{folder === 'clinical_triangles' ? 'Landmarks' : station.level === 'T10' ? 'Front view' : 'Axial view'}</small></div>
      <div className="sp-vid">
        <div className="sp-video-frame" style={{ transformOrigin: scale <= 1 ? '50% 50%' : target.x + '% ' + target.y + '%', transform: `scale(${scale})` }}>
          <img className="nx-svg-overlay" src={assetUrl('media/' + folder + '/' + station.imageFile)} alt={station.subtitle} />
        </div>
        {tour && selected && (
          <svg key={selected.pin} className="nx-svg-overlay" viewBox="0 0 480 270" aria-hidden="true">
            <circle className="clinical-trace" cx={selected.x * 4.8} cy={selected.y * 2.7} r="13" pathLength="1" />
          </svg>
        )}
        {showLabels && <LandmarkLabels targets={station.targets} selected={selected} />}
      </div>
      <div className="sp-tools">
        {guided && <div className="sp-actions clinical-tour">
          <button className="sp-smallbtn primary" type="button" onClick={() => {
            if (!tour) {
              setPin(station.targets[0].pin);
              setScale(1);
              setLabels(true);
            }
            setTour(!tour);
          }}>{tour ? 'Stop tour' : 'Play landmark tour'}</button>
          <small>Follow the teal ring or choose a name.</small>
        </div>}
        <div className="sp-actions" role="group" aria-label="Study each landmark">
          {station.targets.map(item => (
            <button type="button" key={item.pin} aria-pressed={selected === item}
              className={'sp-smallbtn' + (selected === item ? ' primary' : '')}
              onClick={() => {
                setTour(false);
                onInspect?.();
                setPin(selected === item ? undefined : item.pin);
                setScale(1);
                setLabels(true);
              }}>
              {item.pin} · {item.options[item.correct]}
            </button>
          ))}
        </div>
        <div className="sp-explain" aria-live="polite">
          <strong>{target.pin} · {target.options[target.correct]}</strong>
          <p>{target.detail}</p>
        </div>
        <div className="sp-zoom-row">
          <label>Image zoom <input type="range" min="1" max="2" step=".1" value={scale} onChange={e => { setTour(false); setScale(Number(e.target.value)); }} /></label>
          <span className="sp-zoom-value">{scale.toFixed(1)}×</span>
        </div>
        <div className="sp-actions">
          <button type="button" className="sp-smallbtn" aria-pressed={showLabels} onClick={() => { setTour(false); setScale(1); setLabels(!showLabels); }}>
            {showLabels ? 'Hide image labels' : 'Show image labels'}
          </button>
          <button type="button" className="sp-smallbtn" onClick={() => { setTour(false); setScale(1); setLabels(true); setPin(undefined); }}>Show all landmarks</button>
        </div>
      </div>
      <div className="sp-stage-note">{station.subtitle}</div>
    </section>
  );
}

export function Clip({ station, study }: { station: Station; study: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [labels, setLabels] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('');
  const clinicalClip = 'stageNote' in station;
  const folder = clinicalClip ? 'clinical_triangles' : 'diaphragm';
  const orienting = time < (clinicalClip ? station.transition ?? 2 : 2);
  const showLabels = labels && scale <= 1.01;


  function seek(seconds: number) {
    if (video.current && duration) video.current.currentTime = Math.max(0, Math.min(duration, seconds));
  }
  function play() {
    video.current?.play().catch(() => setMessage('Playback could not start. Try Play again.'));
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stage.current?.requestFullscreen();
    } catch { setMessage('Fullscreen is unavailable in this browser.'); }
  }

  return (
    <>
      <div className={study ? 'sp-lab-layout crossing-comparison' : 'sp-lab-layout'}>
        <div className="sp-lab-stage-panel" ref={stage}>
          <div className="sp-lab-panel-head"><b>{station.level} · {station.title}</b><small>{clinicalClip ? 'Animation' : 'Torso animation'}</small></div>
          <div className="sp-vid">
            <div className="sp-video-frame" style={{ transformOrigin: scale <= 1 ? '50% 50%' : clinicalClip ? '50% 50%' : '32% 48%', transform: `scale(${scale})` }}>
              <video ref={video} src={assetUrl('media/' + folder + '/' + station.clipFile)} muted loop={!study} playsInline preload={study ? "auto" : "metadata"}
                aria-label={station.title + ' animation'}
                onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
                onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
                onError={() => setMessage('The video could not load. You can still review the spotter image.')} />
            </div>
            {showLabels && <svg className="nx-svg-overlay" viewBox="0 0 480 270" aria-hidden="true">
              <rect className="jm-callout-box" x="316" y="14" width="155" height="19" rx="4" />
              <text className="jm-callout-text" x="323" y="26">{clinicalClip ? station.title : station.tab + ' · ' + station.title}</text>
            </svg>}
          </div>
          <div className="sp-tools">
            <div className="sp-actions">
              <button className="sp-smallbtn primary" type="button" onClick={() => playing ? video.current?.pause() : play()}>{playing ? 'Pause' : 'Play'}</button>
              <button className="sp-smallbtn" type="button" onClick={() => { seek(0); play(); }}>Restart</button>
              <button className="sp-smallbtn" type="button" onClick={() => seek(time - 2)}>&minus;2s</button>
              <button className="sp-smallbtn" type="button" onClick={() => seek(time + 2)}>+2s</button>
              <button className="sp-smallbtn" type="button" aria-pressed={scale > 1.01} onClick={() => setScale(scale > 1.01 ? 1 : 1.3)}>Focus {scale > 1.01 ? 'on' : 'off'}</button>
              <button className="sp-smallbtn" type="button" aria-pressed={showLabels} onClick={() => { if (!showLabels) setScale(1); setLabels(!showLabels); }}>Labels {showLabels ? 'on' : 'off'}</button>
              <button className="sp-smallbtn" type="button" onClick={fullscreen}>Fullscreen</button>
              <label className="sp-speed-label">Speed <select defaultValue="1" onChange={e => { if (video.current) video.current.playbackRate = Number(e.target.value); }}>
                {[0.5, 0.75, 1, 1.25, 1.5].map(rate => <option key={rate} value={rate}>{rate}&times;</option>)}
              </select></label>
              <span className="sp-time">{clock(time)} / {clock(duration)}</span>
            </div>
            <div className="sp-zoom-row"><label>Timeline <input type="range" min="0" max={duration} step=".05" value={time} onChange={e => seek(Number(e.target.value))} /></label></div>
            <div className="sp-zoom-row"><label>Manual zoom <input type="range" min="1" max="2" step=".1" value={scale} onChange={e => setScale(Number(e.target.value))} /></label><span className="sp-zoom-value">{scale.toFixed(1)}&times;</span></div>
          </div>
          <div className="sp-stage-note" role="status">{message || (clinicalClip ? station.stageNote : 'The moving teal plane shows the approximate level on the torso.')}</div>
          {study && <div className="sp-tools">
            <div className="sp-explain" aria-live="polite">
              <strong>{orienting ? 'Orient yourself' : clinicalClip ? 'Identify the landmarks' : 'Follow the crossing'}</strong>
              <p>{orienting ? (clinicalClip ? station.cue : station.objective + '. Follow the teal plane down the torso.') : station.explanation}</p>
            </div>
            <div className="jm-caveat">{station.caution}</div>
          </div>}
        </div>
        {study ? <CrossingImage station={station} folder={folder} onInspect={() => video.current?.pause()} /> : (
          <aside className="sp-lab-side">
            <div className="sp-explain" aria-live="polite"><strong>{orienting ? 'Orient yourself' : 'Follow the crossing'}</strong><p>{orienting ? 'Locate the diaphragm and spine before following the horizontal plane.' : station.explanation}</p></div>
            <div className="jm-side-block"><h4>Learning objective</h4><p>{station.objective}.</p></div>
            <div className="jm-side-block"><h4>Landmark</h4><p>{station.targets[station.primaryTarget].detail}</p></div>
            <div className="jm-caveat">{station.caution}</div>
          </aside>
        )}
      </div>
      <SectionQuiz station={station} />
    </>
  );
}

export function SectionQuiz({ station }: { station: Station }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const relation = station.relation;
  return (
      <div className="sp-quiz-box">
        <h4>Check your understanding</h4><p>{relation.question}</p>
        <div className="sp-quiz-choices">{relation.options.map((option, i) => (
          <button key={option} type="button" disabled={chosen !== null} onClick={() => setChosen(i)}
            className={chosen === null ? '' : i === relation.answer ? 'correct' : i === chosen ? 'wrong' : ''}>{option}</button>
        ))}</div>
        {chosen !== null && <p className="sp-quiz-feedback" aria-live="polite">{chosen === relation.answer ? 'Correct. ' : 'Review the answer. '}{station.explanation}</p>}
      </div>
  );
}
