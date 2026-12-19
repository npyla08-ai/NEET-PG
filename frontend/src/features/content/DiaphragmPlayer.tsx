import { useRef, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import stations from './diaphragmSpotters.json';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type Station = typeof stations[number];

export function CrossingPlayer({ index, onSelect }: { index: number; onSelect: (index: number) => void }) {
  const { t } = useLanguage();
  const translatedStations = useTranslatedObject(stations);
  return (
    <section className="sp-lab-card" aria-label="Diaphragm interactive video lab">
      <div className="sp-lab-header">
        <div>
          <span className="callout-eyebrow">{t('Interactive video lab')}</span>
          <h3>{t('Follow the diaphragmatic crossings')}</h3>
          <p className="muted">{t('Each clip opens at normal size (1.0×). Follow the slice plane and use Focus to inspect the torso.')}</p>
        </div>
        <span className="jm-status-chip warn">{t('Teaching model')}</span>
      </div>
      <div className="jm-lesson-strip" role="tablist" aria-label="Crossing clips">
        {translatedStations.map((station, i) => (
          <button className="sp-term-btn jm-lesson-tab" key={station.id} type="button" role="tab"
            aria-selected={i === index} onClick={() => onSelect(i)}><strong>{station.tab}</strong></button>
        ))}
      </div>
      <Clip key={translatedStations[index].id} station={translatedStations[index]} />
    </section>
  );
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function Clip({ station }: { station: Station }) {
  const { t } = useLanguage();
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [labels, setLabels] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const showLabels = labels && scale <= 1.01;
  const relation = station.relation;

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
      <div className="sp-lab-layout">
        <div className="sp-lab-stage-panel" ref={stage}>
          <div className="sp-lab-panel-head"><b>{station.title}</b><small>{station.level}</small></div>
          <div className="sp-vid">
            <div className="sp-video-frame" style={{ transformOrigin: scale <= 1 ? '50% 50%' : '32% 48%', transform: `scale(${scale})` }}>
              <video ref={video} src={assetUrl('media/diaphragm/' + station.clipFile)} muted loop playsInline preload="metadata"
                aria-label={station.title + ' animation'}
                onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
                onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
                onError={() => setMessage('The video could not load. The labeled torso and station image are available below the lesson explanation.')} />
            </div>
            {showLabels && <svg className="nx-svg-overlay" viewBox="0 0 480 270" aria-hidden="true">
              <rect className="jm-callout-box" x="235" y="14" width="235" height="19" rx="4" />
              <text className="jm-callout-text" x="242" y="26">{station.tab} · {station.title}</text>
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
          <div className="sp-stage-note" role="status">{message || 'The clip label is visible at normal zoom when Labels is on.'}</div>
        </div>
        <aside className="sp-lab-side">
          <div className="sp-explain" aria-live="polite"><strong>{time < 2 ? t('Orient yourself') : t('Follow the crossing')}</strong><p>{time < 2 ? t('Locate the diaphragm and spine before following the horizontal plane.') : station.explanation}</p></div>
          <div className="jm-side-block"><h4>{t('Learning objective')}</h4><p>{station.objective}.</p></div>
          <div className="jm-side-block"><h4>{t('Landmark')}</h4><p>{station.targets[station.primaryTarget].detail}</p></div>
          <div className="jm-caveat">{station.caution}</div>
        </aside>
      </div>
      <div className="sp-quiz-box">
        <h4>{t('Check your understanding')}</h4><p>{relation.question}</p>
        <div className="sp-quiz-choices">{relation.options.map((option, i) => (
          <button key={option} type="button" disabled={chosen !== null} onClick={() => setChosen(i)}
            className={chosen === null ? '' : i === relation.answer ? 'correct' : i === chosen ? 'wrong' : ''}>{option}</button>
        ))}</div>
        {chosen !== null && <p className="sp-quiz-feedback" aria-live="polite">{chosen === relation.answer ? 'Correct. ' : 'Review the crossing. '}{station.explanation}</p>}
      </div>
    </>
  );
}
