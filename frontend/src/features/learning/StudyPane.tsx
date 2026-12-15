import type { LearningSession } from './prototypeLessons';
import { draftMetadata, lessonDrafts } from './lessonDrafts';
import { MedicalValidationCard } from '../review/MedicalValidationCard';

export function StudyPane({ session, unitId = 'PROTOTYPE', unitTitle = 'Editorial Lesson' }: { session: LearningSession; unitId?: string; unitTitle?: string }) {
  const draft = Object.prototype.hasOwnProperty.call(lessonDrafts, session.id) ? lessonDrafts[session.id] : undefined;
  if (!draft) {
    return (
      <section className="learning-pane" aria-labelledby="study-pane-title">
        <div className="eyebrow">DETAILED STUDY · EDITORIAL DRAFT</div>
        <h2 id="study-pane-title">{session.heading}</h2>
        <p className="lead">{session.focus}</p>
        <p className="draft-status">Draft notes for this session are not available yet.</p>
      </section>
    );
  }
  return <section className="learning-pane" aria-labelledby="study-pane-title">
    <div className="eyebrow">DETAILED STUDY · EDITORIAL DRAFT</div>
    <h2 id="study-pane-title">{session.heading}</h2>
    <p className="lead">{session.focus}</p>
    <p className="draft-status">Version {draftMetadata.version} · {draftMetadata.reviewStatus}</p>
    <h3>Learning objectives</h3><ul className="learning-points">{draft.objectives.map(item => <li key={item}>{item}</li>)}</ul>
    {draft.sections.map(section => <div className="lesson-text" key={section.title}><h3>{section.title}</h3><p>{section.text}</p></div>)}
    <h3>Check your understanding</h3><p>{draft.recall.question}</p>
    <details key={session.id} className="recall-answer"><summary>Reveal explanation</summary><p>{draft.recall.answer}</p></details>
    <h3>Authoring references</h3><ul className="lesson-references">{draft.references.map(ref => <li key={ref.url}><a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a></li>)}</ul>
    <p className="draft-status">This is a focused draft, not complete NEET-PG coverage or a medically approved textbook chapter.</p>

    {/* Medical Expert Validation Box for prototype subtopics */}
    <MedicalValidationCard
      key={`${unitId}-${session.id}`}
      unitId={unitId}
      unitTitle={unitTitle}
      sessionId={session.id}
      sessionHeading={session.heading}
    />
  </section>;
}
