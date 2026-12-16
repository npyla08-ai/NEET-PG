import { useState } from 'react';
import { assetUrl } from '../../lib/assets';
const slides = {
  cortex: { title: 'Human kidney cortex', file: 'kidney-cortex.jpg', source: 'https://commons.wikimedia.org/wiki/File:Kidney-Cortex.JPG', guide: 'Survey the field for a rounded renal corpuscle and compare the surrounding tubular profiles. Confirm your interpretation with the Detailed Study references.' },
  medulla: { title: 'Human kidney medulla', file: 'kidney-medulla.jpg', source: 'https://commons.wikimedia.org/wiki/File:Kidney-medulla.JPG', guide: 'Look for grouped tubular profiles and compare their lining and orientation. Do not use colour alone to name a tubule.' },
};
type Region = keyof typeof slides;
function Slide({ region, guides }: { region: Region; guides: boolean }) {
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  const slide = slides[region];
  return <figure className="microscopy-figure">
    <figcaption><strong>{slide.title}</strong></figcaption>
    <label className="visual-field">Digital zoom: {zoom.toFixed(1)}×<input aria-label={`${slide.title} zoom`} type="range" min={1} max={3} step={.25} value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
    <div className="slide-viewport" tabIndex={0} role="region" aria-label={`${slide.title}: scroll to pan when zoomed`}>
      {failed ? <p>Image unavailable. Use the source link below and the text lesson.</p> : <img src={assetUrl(`medical-assets/${slide.file}`)} alt={`${slide.title}, microscopy photograph by Jpogi; identification requires medical review`} style={{ width: `${zoom * 100}%` }} loading="lazy" onError={() => setFailed(true)} />}
    </div>
    {guides && <p className="observation-guide">{slide.guide}</p>}
    <p className="draft-status"><a href={slide.source} target="_blank" rel="noreferrer">Source and public-domain declaration</a> · Jpogi; colour revision by Tilifa Ocaufa. Image stored unchanged. No calibrated scale or stain metadata is asserted.</p>
  </figure>;
}
export function HistologyLab({ sessionId }: { sessionId: string }) {
  const [region, setRegion] = useState<Region>(sessionId === 'medulla' ? 'medulla' : 'cortex');
  const [compare, setCompare] = useState(sessionId === 'orientation');
  const [guides, setGuides] = useState(sessionId !== 'identification');
  return <div className="medical-visual">
    <div className="practice-actions"><button className="learning-control" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Single-image view' : 'Compare cortex and medulla'}</button><button className="learning-control" aria-pressed={guides} onClick={() => setGuides(!guides)}>{guides ? 'Hide observation guide' : 'Show observation guide'}</button></div>
    {!compare && <label className="visual-field">Kidney region<select value={region} onChange={e => setRegion(e.target.value as Region)}><option value="cortex">Cortex</option><option value="medulla">Medulla</option></select></label>}
    <p className="draft-status">Scroll inside a zoomed image to pan. These are two separate photographs, not a whole slide or diagnostic viewer. Observation guides are editorial drafts.</p>
    <div className={compare ? 'slide-comparison' : ''}>{compare ? <><Slide key="cortex" region="cortex" guides={guides} /><Slide key="medulla" region="medulla" guides={guides} /></> : <Slide key={region} region={region} guides={guides} />}</div>
  </div>;
}
