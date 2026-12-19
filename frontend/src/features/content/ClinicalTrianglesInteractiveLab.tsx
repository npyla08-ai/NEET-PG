import { useState } from 'react';
import { Clip, CrossingImage, SectionQuiz } from './DiaphragmPlayer';
import stations from './clinicalTrianglesSpotters.json';

export function ClinicalTrianglesInteractiveLab({ onSpotters }: { onSpotters: () => void }) {
  const [index, setIndex] = useState(0);
  const station = stations[index];
  return (
    <section className="diaphragm-lab clinical-triangles" aria-label="Imaging planes and surface triangles">
      <div className="sp-lab-card">
        <header className="sp-lab-header">
          <div>
            <span className="callout-eyebrow">Interactive anatomy lab</span>
            <h3>Imaging planes and surface triangles</h3>
            <p className="muted">Each view opens at 1.0×. Select a landmark to study its position, then hide the labels for recall.</p>
          </div>
          <span className="jm-status-chip warn">Pending faculty review</span>
        </header>
        <div className="jm-lesson-strip" role="tablist" aria-label="Clinical anatomy views">
          {stations.map((item, i) => (
            <button type="button" role="tab" aria-selected={index === i} key={item.id}
              className={'sp-term-btn jm-lesson-tab' + (index === i ? ' active' : '')}
              onClick={() => setIndex(i)}>
              {item.tab} · {item.clipFile ? 'Video' : 'Tour'}
            </button>
          ))}
        </div>
        {station.clipFile ? <Clip key={station.id} station={station} study /> : (
          <div key={station.id} className="clinical-tour-panel">
            <div className="sp-lab-layout">
              <CrossingImage station={station} folder="clinical_triangles" />
              <aside className="sp-lab-side">
                <h4>{station.title}</h4>
                <div className="sp-explain"><strong>How to read the image</strong><p>{station.explanation}</p></div>
                <div className="jm-caveat">{station.caution}</div>
              </aside>
            </div>
            <SectionQuiz station={station} />
          </div>
        )}
        <button type="button" className="learning-control" onClick={onSpotters}>Practise Session 3 spotters · Planes &amp; triangles</button>
      </div>
    </section>
  );
}
