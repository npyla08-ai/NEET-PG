import { useState } from 'react';
import { Clip, CrossingImage, SectionQuiz } from './DiaphragmPlayer';
import stations from './clinicalTrianglesSpotters.json';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

export function ClinicalTrianglesInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [index, setIndex] = useState(0);
  const { t } = useLanguage();
  const translatedStations = useTranslatedObject(stations);
  const rawStation = stations[index];
  const station = translatedStations[index];
  return (
    <section className="diaphragm-lab clinical-triangles" aria-label="Imaging planes and surface triangles">
      <div className="sp-lab-card">
        <header className="sp-lab-header">
          <div>
            <span className="callout-eyebrow">{t('Interactive anatomy lab')}</span>
            <h3>{t('Imaging planes and surface triangles')}</h3>
            <p className="muted">{t('Each view opens at 1.0×. Select a landmark to study its position, then hide the labels for recall.')}</p>
          </div>
          <span className="jm-status-chip warn">{t('Pending faculty review')}</span>
        </header>
        <div className="jm-lesson-strip" role="tablist" aria-label="Clinical anatomy views">
          {translatedStations.map((item, i) => (
            <button type="button" role="tab" aria-selected={index === i} key={stations[i].id}
              className={'sp-term-btn jm-lesson-tab' + (index === i ? ' active' : '')}
              onClick={() => setIndex(i)}>
              {item.tab} · {t(stations[i].clipFile ? 'Video' : 'Tour')}
            </button>
          ))}
        </div>
        {rawStation.clipFile ? <Clip key={rawStation.id} station={rawStation} study /> : (
          <div key={rawStation.id} className="clinical-tour-panel">
            <div className="sp-lab-layout">
              <CrossingImage station={rawStation} folder="clinical_triangles" />
              <aside className="sp-lab-side">
                <h4>{station.title}</h4>
                <div className="sp-explain"><strong>{t('How to read the image')}</strong><p>{station.explanation}</p></div>
                <div className="jm-caveat">{station.caution}</div>
              </aside>
            </div>
            <SectionQuiz station={rawStation} />
          </div>
        )}
        <button type="button" className="learning-control" onClick={onSpotters}>{t('Practise Session 3 spotters · Planes & triangles')}</button>
      </div>
    </section>
  );
}
