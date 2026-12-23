import { useEffect, useState, type CSSProperties } from 'react';
import { assetUrl } from '../../lib/assets';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
import diaphragm from './diaphragmSpotters.json';
import clinical from './clinicalTrianglesSpotters.json';
import abdominal from './abdominalLevelsSpotters.json';
import { CrossingPlayer } from './DiaphragmPlayer';
import './DiaphragmLab.css';

export const DIAPHRAGM_UNIT = 'ANAT-S01-C07-U02';
export const sectionalSessions = {
  [DIAPHRAGM_UNIT + '-s1']: { title: 'Diaphragm · T8–T12', folder: 'diaphragm', key: 'diaphragm', stations: diaphragm },
  [DIAPHRAGM_UNIT + '-s2']: { title: 'Abdomen & pelvis · L1–S3', folder: 'abdominal_levels', key: 'abdominal', stations: abdominal },
  [DIAPHRAGM_UNIT + '-s3']: { title: 'Imaging planes & triangles', folder: 'clinical_triangles', key: 'clinical', stations: clinical },
};

export function pinCount(set: typeof sectionalSessions[string]) {
  return set.stations.reduce((sum, station) => sum + station.targets.length, 0);
}

export function SectionalSpotterLab({ userId, sessionId }: { userId: string; sessionId: string }) {
  const set = sectionalSessions[sessionId];
  const rawStations = set.stations;
  const isDiaphragm = set.key === 'diaphragm';
  const media = assetUrl('media/' + set.folder + '/');
  const [index, setIndex] = useState(0);
  const [recall, setRecall] = useState(true);
  const [pin, setPin] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [explored, setExplored] = useState<string[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const [completed, setCompleted] = useState<number[]>([]);
  const [zoom, setZoom] = useState(1);
  const [reviewMarker, setReviewMarker] = useState<number | null>(null);
  const [relationChoice, setRelationChoice] = useState<number | null>(null);
  const { t } = useLanguage();
  const translatedSet = useTranslatedObject(set);
  const stations = translatedSet.stations;
  const station = stations[index];
  const rawStation = rawStations[index];
  const relation = station.relation;
  const target = station.targets[pin];
  const storageKey = 'pg_' + set.key + '_visual_spotters_v1:' + userId;
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
      return Object.fromEntries(Object.entries(stored).filter(([, value]) => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 4)) as Record<string, number>;
    } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(answers)); } catch { /* Storage is optional. */ }
  }, [answers, storageKey]);
  const answerKey = rawStation.id + ':' + rawStation.targets[pin].pin;
  const chosen = answers[answerKey];
  const activePin = recall ? pin : reviewMarker ?? choice ?? 0;
  const focus = station.targets[activePin];
  const correct = choice === rawStation.primaryTarget;
  const pinLetter = (i: number) => String.fromCharCode(65 + i);
  function selectPin(next: number) {
    setPin(next);
    setRevealed(false);
  }
  function toggleAnswer() {
    const id = rawStation.level + pinLetter(pin);
    if (!revealed && !explored.includes(id)) setExplored([...explored, id]);
    setRevealed(!revealed);
  }
  function go(next: number) {
    selectPin(0);
    setChoice(completed.includes(next) ? rawStations[next].primaryTarget : null);
    setZoom(1);
    setReviewMarker(null);
    setRelationChoice(null);
    setIndex(next);
  }
  function selectMarker(marker: number) {
    if (correct) {
      setReviewMarker(marker);
      return;
    }
    setChoice(marker);
    if (marker === rawStation.primaryTarget) setCompleted([...completed, index]);
  }
  function reset() {
    setAnswers({});
    setCompleted([]);
    setExplored([]);
    go(0);
    setChoice(null);
  }
  return (
    <section className="embedded-spotter-lab u01-atlas-spotter-lab diaphragm-ospe" aria-labelledby="crossing-spotters-heading">
      <header className="embedded-spotter-header">
        <h3 id="crossing-spotters-heading">{translatedSet.title} · {t('Visual spotters')}</h3>
        <div className="diaphragm-ospe-header-actions">
          <span className="diaphragm-ospe-progress" role="status">{recall ? `${Object.keys(answers).length} / ${pinCount(set)} ${t('pins answered')}` : `${completed.length} / ${stations.length} ${t('identified')}`}</span>
          <button className="learning-control" type="button" onClick={reset} disabled={!Object.keys(answers).length && !explored.length && !completed.length && choice === null && index === 0 && pin === 0}>{t('Reset progress')}</button>
        </div>
      </header>
      <div className="diaphragm-actions diaphragm-mode" aria-label="Practice mode">
        <button type="button" aria-pressed={recall} onClick={() => { setRecall(true); setZoom(1); }}>{t('Pin recall')}</button>
        <button type="button" aria-pressed={!recall} onClick={() => { setRecall(false); setZoom(1); }}>{t('Test yourself')}</button>
      </div>
      <nav role="tablist" className="u01-topic-bar" aria-label="Spotter stations">
        {stations.map((item, i) => (
          <button key={rawStations[i].level} type="button" className="learning-control" role="tab" aria-selected={index === i} onClick={() => go(i)}>
            {recall ? item.tab : `${t('Station')} ${i + 1}`}{!recall && completed.includes(i) && ` (${t('identified')})`}
          </button>
        ))}
      </nav>
      <div className="embedded-spotter-grid diaphragm-spotter-layout">
        <section className="embedded-spotter-stage" aria-label="Spotter image stage">
          <div className="embedded-spotter-stage-bar">
            <span>{station.subtitle}</span>
            <span>{t('Station')} {index + 1} / {stations.length}</span>
          </div>
          <p className="diaphragm-mobile-prompt">{recall ? `${t('Identify the structure at pin')} ${pinLetter(pin)}` : station.objective}</p>
          <div className="u01-atlas-viewport" key={index} tabIndex={zoom > 1 ? 0 : undefined} aria-label="Spotter image view">
            <div className="u01-atlas-canvas" style={{ transform: `scale(${zoom})`, transformOrigin: zoom <= 1 ? '50% 50%' : `${focus.x}% ${focus.y}%`, '--spotter-scale': zoom } as CSSProperties}>
              <img className={recall ? undefined : choice === null ? 'uncued-spotter' : correct ? undefined : 'dimmed-spotter'} src={media + station.imageFile} alt={station.subtitle} />
              <div className="u01-pin-layer">
              {station.targets.map(({ x, y, pin: letter, options, correct: answer }, i) => (
                <button
                  key={letter}
                  type="button"
                  className={`spotter-pin-dot ${(recall || choice !== null) && activePin === i ? 'selected' : ''} ${answers[rawStation.id + ':' + letter] !== undefined ? 'visited' : ''}`}
                  style={{ left: x + '%', top: y + '%' }}
                  data-result={!recall && choice === i ? (correct ? 'correct' : 'incorrect') : undefined}
                  data-review={(recall ? pin === i : correct && reviewMarker === i) ? 'true' : undefined}
                  aria-label={recall ? 'Pin ' + pinLetter(i) : correct ? 'Show ' + options[answer] : 'Select marker ' + (i + 1)}
                  aria-pressed={recall ? pin === i : correct ? (reviewMarker ?? choice) === i : choice === i}
                  onClick={() => recall ? selectPin(i) : selectMarker(i)}
                >{letter}</button>
              ))}
              </div>
            </div>
          </div>
          <div className="embedded-spotter-stage-bar diaphragm-zoom-bar" aria-label="Image magnification">
            <button className="u01-zoom-btn" type="button" aria-label="Zoom out" disabled={zoom <= 0.8} onClick={() => setZoom(Math.max(0.8, Number((zoom - 0.2).toFixed(1))))}>&minus;</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button className="u01-zoom-btn" type="button" aria-label="Zoom in" disabled={zoom >= 2.6} onClick={() => setZoom(Math.min(2.6, Number((zoom + 0.2).toFixed(1))))}>+</button>
            <button className="u01-subview-btn" type="button" disabled={zoom === 1} onClick={() => setZoom(1)}>{t('Fit image')}</button>
          </div>
        </section>
        <aside className="embedded-spotter-detail diaphragm-question" aria-label="Spotter question">
          {recall ? (
            <>
              <div className="spotter-pin-pills" aria-label="Choose a pin">
                {station.targets.map((marker, i) => (
                  <button key={`${rawStation.id}-pill-${marker.pin}-${i}`} type="button" aria-pressed={pin === i}
                    className={`spotter-pin-pill ${pin === i ? 'selected' : ''} ${explored.includes(station.level + pinLetter(i)) ? 'seen' : ''}`}
                    onClick={() => selectPin(i)}>{pinLetter(i)}</button>
                ))}
              </div>
              <h4>{target.ask}</h4>
              <div className="sp-quiz-choices">
                {target.options.map((option, i) => (
                  <button key={`${rawStation.id}-opt-${i}`} type="button" disabled={chosen !== undefined}
                    className={chosen === undefined ? '' : i === target.correct ? 'correct' : i === chosen ? 'wrong' : ''}
                    onClick={() => setAnswers(previous => ({ ...previous, [answerKey]: i }))}>{option}</button>
                ))}
              </div>
              {chosen !== undefined && <p className="u01-answer-box" aria-live="polite">{t(chosen === target.correct ? 'Correct.' : 'Review answer.')} {target.options[target.correct]}. {target.detail}</p>}
              <button className="primary-action learning-control" type="button" aria-expanded={revealed} onClick={toggleAnswer}>
                {revealed ? t('Hide answer') : t('Reveal answer')}
              </button>
              {revealed && (
                <div className="u01-answer-box" role="status">
                  <strong>{station.targets[pin].options[station.targets[pin].correct]}</strong>
                  {(!isDiaphragm || pin === station.primaryTarget) && <p>{target.detail}</p>}
                </div>
              )}
              <div className="diaphragm-actions" aria-label="Pin navigation">
                <button type="button" onClick={() => selectPin((pin + station.targets.length - 1) % station.targets.length)}>{t('Previous pin')}</button>
                <button type="button" onClick={() => selectPin((pin + 1) % station.targets.length)}>{t('Next pin')}</button>
              </div>
            </>
          ) : (
            <>
              <h4>{station.objective}</h4>
              <p className="diaphragm-caption">{t('A correct answer brings the image into full colour. An incorrect answer dims it and shows a hint.')}</p>
              <p role="status">{choice === null ? t('Tap the pin on the structure named in the question.') : correct ? t('Correct landmark. Select a name below to locate it, then answer the relationship question.') : `${t('Try again.')} ${station.hint}`}</p>
              {correct && (
                <section className="diaphragm-marker-review" aria-label="Marker names">
                  <h4>{t('What each marker shows')}</h4>
                  <ul className="diaphragm-actions">
                    {station.targets.map((marker, i) => (
                      <li key={`${rawStation.id}-rev-${marker.pin}-${i}`}>
                        <button type="button" aria-pressed={(reviewMarker ?? choice) === i} onClick={() => setReviewMarker(i)}>
                          {marker.options[marker.correct]}{i === station.primaryTarget && ` (${t('answer')})`}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {correct && (
                <fieldset className="diaphragm-relationship">
                  <legend>{relation.question}</legend>
                  <div className="diaphragm-actions">
                    {relation.options.map((option, i) => (
                      <button key={`${rawStation.id}-rel-${i}`} type="button" data-result={relationChoice === i ? (i === relation.answer ? 'correct' : 'incorrect') : undefined} aria-pressed={relationChoice === i} onClick={() => setRelationChoice(i)}>{option}</button>
                    ))}
                  </div>
                  <p role="status">{relationChoice === null ? '' : relationChoice === relation.answer ? station.explanation : !isDiaphragm ? `${t('Try again.')} ${station.explanation}` : t('Try again. Use the relationship at the diaphragmatic crossing.')}</p>
                </fieldset>
              )}
            </>
          )}
          <div className="diaphragm-actions" aria-label="Spotter navigation">
            <button type="button" disabled={index === 0} onClick={() => go(index - 1)}>{t('Previous')}</button>
            <button type="button" disabled={index === stations.length - 1} onClick={() => go(index + 1)}>{t('Next spotter')}</button>
          </div>
        </aside>
      </div>
      {isDiaphragm && <div className="diaphragm-ospe-reference"><details><summary>{t('Review the crossing animation')}</summary><CrossingPlayer index={index} onSelect={go} /></details></div>}
    </section>
  );
}
