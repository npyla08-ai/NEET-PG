import { useState } from 'react';
import { assetUrl } from '../../lib/assets';
import stations from './diaphragmSpotters.json';
import { CrossingPlayer } from './DiaphragmPlayer';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
import './DiaphragmLab.css';

const media = assetUrl('media/diaphragm/');
const torsoLabels = [
  {
    name: 'Ribs',
    paths: [
      'M171 13 Q205 45 276 62 M130 81 Q156 119 241 145 M111 157 Q127 204 205 229 M106 232 Q123 274 203 308',
      'M685 11 Q665 48 575 62 M721 77 Q696 120 604 147 M736 156 Q709 210 636 230 M741 231 Q725 276 653 309',
      'M112 340 Q123 386 194 402 M122 432 Q140 472 182 472 M718 343 Q701 386 634 402 M715 431 Q694 467 650 471',
    ],
    note: 'Follow the curved ribs on both sides of the lower chest.',
  },
  {
    name: 'Diaphragm',
    paths: ['M160 270 Q228 223 304 220 Q344 221 377 244', 'M480 257 Q558 223 624 251 Q655 263 682 289'],
    note: 'Follow the muscular dome between the chest and abdomen.',
  },
  {
    name: 'Inferior vena cava',
    paths: ['M383 310 Q382 371 385 430 Q394 512 387 624 L376 708'],
    note: 'Trace the vessel toward the central tendon. The classical crossing is T8.',
  },
  {
    name: 'Oesophagus',
    paths: ['M451 12 Q449 80 445 145 Q444 201 451 235'],
    note: 'Follow the tube down toward the stomach. The classical crossing is T10.',
  },
  {
    name: 'Stomach',
    paths: ['M466 331 Q469 367 497 397 Q518 414 552 420 Q590 464 586 510 Q566 554 513 561 Q461 570 431 539 Q413 513 438 494 Q466 479 485 482 Q494 445 478 420 Q454 386 449 351 Q447 338 466 331 Z'],
    note: 'Use the stomach to orient yourself and trace back to the oesophagus.',
  },
  {
    name: 'Descending aorta',
    paths: ['M435 574 Q435 609 425 654 L395 708', 'M425 654 Q451 681 473 715'],
    note: 'Trace the artery down to its bifurcation. Its passage behind the diaphragm is classically at T12.',
  },
];

function TorsoLandmarks() {
  const [selected, setSelected] = useState<number | null>(null);
  const { t } = useLanguage();
  const translatedLabels = useTranslatedObject(torsoLabels);
  const part = selected === null ? null : translatedLabels[selected];
  return (
    <section aria-labelledby="torso-landmarks">
      <h4 id="torso-landmarks">{t('Identify the structures on the torso')}</h4>
      <div className="diaphragm-grid">
        <figure>
          <div className="diaphragm-spotter diaphragm-torso">
            <img src={media + 'spotter_02_oesophageal.webp'} alt="Anterior torso showing the ribs, diaphragm, inferior vena cava, oesophagus, stomach and descending aorta" />
            {part && (
              <svg className="diaphragm-structure-highlight" viewBox="0 0 1304 736" aria-hidden="true">
                {part.paths.map((path) => <path key={path} d={path} />)}
              </svg>
            )}
          </div>
          <figcaption className="diaphragm-caption">{t('Anterior teaching illustration')}</figcaption>
        </figure>
        <div>
          <div className="diaphragm-label-list" aria-label="Torso labels">
            {translatedLabels.map((item, index) => (
              <button key={torsoLabels[index].name} type="button" aria-pressed={selected === index} onClick={() => setSelected(selected === index ? null : index)}>{item.name}</button>
            ))}
          </div>
          <p className="diaphragm-caption" role="status">{part?.note ?? t('Choose a structure to highlight it. Select it again to clear the highlight.')}</p>
        </div>
      </div>
    </section>
  );
}

export function DiaphragmInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [index, setIndex] = useState(0);
  const [showLandmark, setShowLandmark] = useState(true);
  const { t } = useLanguage();
  const translatedStations = useTranslatedObject(stations);

  const landmark = translatedStations[index];
  const { x, y } = landmark.targets[landmark.primaryTarget];

  return (
    <section className="diaphragm-lab" aria-labelledby="crossings-heading">
      <h3 id="crossings-heading">{t('Three crossings of the diaphragm')}</h3>
      <p>{t('The diaphragm separates the chest from the abdomen. Use the torso to locate the three structures, then follow the slice plane to compare how each crosses.')}</p>
      <TorsoLandmarks />
      <CrossingPlayer index={index} onSelect={(next) => { setIndex(next); setShowLandmark(true); }} />
      <div className="diaphragm-grid">
        <figure>
          <div className="diaphragm-spotter">
            <img src={media + landmark.imageFile} alt={landmark.subtitle} />
            {showLandmark && <span className="diaphragm-landmark" style={{ left: x + '%', top: y + '%' }} aria-hidden="true" />}
          </div>
          <figcaption className="diaphragm-caption">{landmark.subtitle}</figcaption>
        </figure>
        <div className="diaphragm-detail">
          <strong>{landmark.title}</strong>
          <p>{landmark.explanation}</p>
          <div className="diaphragm-actions">
            <button type="button" aria-pressed={showLandmark} onClick={() => setShowLandmark(!showLandmark)}>{showLandmark ? t('Hide landmark') : t('Show landmark')}</button>
          </div>
        </div>
      </div>
      <table className="lesson-comparison-table">
        <caption>{t('Classical levels and their landmarks')}</caption>
        <thead><tr><th scope="col">{t('Level')}</th><th scope="col">{t('Structure')}</th><th scope="col">{t('Relationship')}</th></tr></thead>
        <tbody>
          <tr><th scope="row">T8</th><td>{t('IVC')}</td><td>{t('Central tendon')}</td></tr>
          <tr><th scope="row">T10</th><td>{t('Oesophagus')}</td><td>{t('Muscular sling, mainly right crus')}</td></tr>
          <tr><th scope="row">T12</th><td>{t('Aorta')}</td><td>{t('Posterior to diaphragm, between crura')}</td></tr>
        </tbody>
      </table>
      <div className="diaphragm-actions"><button type="button" onClick={onSpotters}>{t('Test yourself with image spotters')}</button></div>
      <small><a href="https://www.ncbi.nlm.nih.gov/books/NBK519558/">{t('Anatomy reference')}</a></small>
    </section>
  );
}

