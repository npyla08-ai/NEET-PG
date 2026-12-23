import { useId, useState } from 'react';
import { assetUrl } from '../../lib/assets';
import { CrossingPlayer } from './DiaphragmPlayer';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
import './DiaphragmLab.css';

const media = assetUrl('media/diaphragm/');
const torsoLabels = [
  {
    name: 'Ribs', kind: 'Chest wall', anchor: [673, 212], width: 32,
    paths: [
      'M169 7 Q202 45 273 60', 'M682 7 Q645 47 570 61',
      'M131 83 Q159 126 235 142', 'M716 84 Q692 126 612 143',
      'M116 161 Q143 206 204 226', 'M734 160 Q704 209 640 227',
      'M112 250 Q143 304 192 310', 'M739 251 Q714 298 653 311',
      'M113 342 Q136 385 173 399', 'M732 342 Q715 382 670 399',
      'M125 439 Q142 466 168 474', 'M722 437 Q707 465 679 474',
    ],
    note: 'Follow the paired curved bones down the chest wall. The lower ribs overlap the domes of the diaphragm in this front view.',
  },
  {
    name: 'Diaphragm', kind: 'Muscle', anchor: [593, 248], width: 60,
    paths: [
      'M405 253 C342 202 244 211 184 254 Q147 287 136 341',
      'M464 263 C538 238 625 229 673 284 Q699 307 711 349',
    ],
    note: 'Look beneath the lower ribs for two red muscular domes. Together they separate the chest from the abdomen.',
  },
  {
    name: 'Inferior vena cava', kind: 'Vein · T8', anchor: [379, 320], width: 43,
    paths: ['M389 711 C394 618 390 547 386 480 L377 301'],
    note: 'Follow the blue vessel up the patient’s right side, on your left. It passes through the central tendon at the classical T8 level.',
  },
  {
    name: 'Oesophagus', kind: 'Digestive tract · T10', anchor: [445, 152], width: 46,
    paths: ['M452 8 Q441 153 447 239', 'M464 324 Q468 368 503 406'],
    note: 'Trace the pink tube down to the stomach. The gap in the trace is where the diaphragm hides the tube. Its classical crossing is T10.',
  },
  {
    name: 'Stomach', kind: 'Digestive tract', anchor: [561, 464], width: 20,
    paths: ['M496 421 Q507 403 530 376 Q542 368 550 396 L605 505 C575 558 526 585 454 560 C413 549 404 504 440 491 Q460 486 474 488 Q498 469 496 421 Z'],
    note: 'Find the curved pink pouch on the patient’s left, on your right. Follow its upper end back to the oesophagus.',
  },
  {
    name: 'Descending aorta', kind: 'Artery · T12', anchor: [437, 621], width: 37,
    paths: ['M444 439 L442 480', 'M438 568 L437 677', 'M437 677 L393 731', 'M437 677 L477 731'],
    note: 'Follow the visible red artery behind the stomach to its fork. The T12 crossing lies behind the diaphragm, out of view here.',
  },
];

function TorsoLandmarks() {
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [replay, setReplay] = useState(0);
  const maskId = useId();
  const { t } = useLanguage();
  const translatedLabels = useTranslatedObject(torsoLabels);
  const part = translatedLabels[index];
  const rawPart = torsoLabels[index];
  const [x, y] = rawPart.anchor;

  function select(next: number) {
    setIndex(next);
    setHidden(false);
    setReplay(value => value + 1);
  }

  return (
    <section className="torso-study" aria-labelledby="torso-landmarks">
      <h4 id="torso-landmarks">{t('Identify the structures on the torso')}</h4>
      <div className="diaphragm-label-list" role="group" aria-label="Torso structures">
        {translatedLabels.map((item, i) => (
          <button key={torsoLabels[i].name} type="button" aria-pressed={index === i} onClick={() => select(i)}>
            <span aria-hidden="true">0{i + 1}</span>{item.name}
          </button>
        ))}
      </div>
      <figure className="sp-lab-stage-panel">
        <div className="diaphragm-torso">
          <img src={media + 'spotter_02_oesophageal.webp'} alt="Front view of the lower chest and upper abdomen. The patient’s right is on your left." />
          {!hidden && (
            <svg key={replay} className="nx-svg-overlay" viewBox="0 0 1304 736" aria-hidden="true">
              <mask id={maskId}>
                <rect width="1304" height="736" fill="white" />
                {rawPart.paths.map(path => (
                  <path key={path} d={path} stroke="black" strokeWidth={rawPart.width} strokeLinecap="round" fill={path.endsWith('Z') ? 'black' : 'none'} />
                ))}
              </mask>
              <rect width="1304" height="736" fill="#030b17" opacity=".48" mask={`url(#${maskId})`} />
              {rawPart.paths.map((path, i) => (
                <path key={path} d={path} pathLength="1" className="torso-trace"
                  style={{ animationDelay: (index === 0 ? Math.floor(i / 2) * 0.2 : index === 1 ? 0 : Math.min(i, 2) * 0.55) + 's' }} />
              ))}
              <path d={`M${x} ${y} H760 L860 368 H914`} fill="none" stroke="#d6fff7" strokeWidth="3" strokeDasharray="9 7" />
              <circle cx={x} cy={y} r="12" className="jm-callout-dot" style={{ strokeWidth: 4 }} />
              <g textAnchor="middle" fontWeight="700">
                <text x="1070" y="276" fontSize="34" fill="#5eead4">{part.kind}</text>
                {part.name.split(/ (?=vena cava|aorta)/).map((line, i) => (
                  <text key={i} x="1070" y={374 + i * 62} fontSize="54" fill="#fff">{line}</text>
                ))}
              </g>
            </svg>
          )}
        </div>
        <figcaption className="sp-tools">
          <div className="sp-actions">
            <button type="button" className="sp-smallbtn primary" onClick={() => select(index)}>{t('Replay trace')}</button>
            <button type="button" className="sp-smallbtn" aria-pressed={!hidden} onClick={() => setHidden(!hidden)}>{hidden ? t('Show highlight') : t('Hide highlight')}</button>
            <button type="button" className="sp-smallbtn" onClick={() => select((index + 1) % translatedLabels.length)}>{t('Next structure')} →</button>
          </div>
          <div className="torso-note" aria-live="polite">
            <strong>{part.name}</strong>
            <p>{hidden ? t('Locate this structure on the torso, then show the highlight to check your answer.') : part.note}</p>
          </div>
        </figcaption>
      </figure>
    </section>
  );
}

export function DiaphragmInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [index, setIndex] = useState(0);
  const { t } = useLanguage();

  return (
    <section className="diaphragm-lab" aria-labelledby="crossings-heading">
      <h3 id="crossings-heading">{t('Three crossings of the diaphragm')}</h3>
      <p>{t('The diaphragm separates the chest from the abdomen. Use the torso to locate the three structures, then follow the slice plane to compare how each crosses.')}</p>
      <TorsoLandmarks />
      <CrossingPlayer index={index} onSelect={setIndex} study />
      <table className="lesson-comparison-table">
        <caption>{t('Classical levels and their landmarks')}</caption>
        <thead><tr><th scope="col">{t('Level')}</th><th scope="col">{t('Structure')}</th><th scope="col">{t('Relationship')}</th></tr></thead>
        <tbody>
          <tr><th scope="row">T8</th><td>{t('IVC')}</td><td>{t('Central tendon')}</td></tr>
          <tr><th scope="row">T10</th><td>{t('Oesophagus')}</td><td>{t('Muscular sling, mainly right crus')}</td></tr>
          <tr><th scope="row">T12</th><td>{t('Aorta')}</td><td>{t('Posterior to diaphragm, between crura')}</td></tr>
        </tbody>
      </table>
      <div className="diaphragm-actions"><button type="button" onClick={onSpotters}>{t('Practise Session 1 spotters · Diaphragm')}</button></div>
      <small><a href="https://www.ncbi.nlm.nih.gov/books/NBK519558/">{t('Anatomy reference')}</a></small>
    </section>
  );
}

