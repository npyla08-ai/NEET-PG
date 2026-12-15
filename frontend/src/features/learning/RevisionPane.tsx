import type { LearningSession } from './prototypeLessons';
import { lessonDrafts } from './lessonDrafts';
export function RevisionPane({ session }: { session: LearningSession }) {
  const draft = Object.prototype.hasOwnProperty.call(lessonDrafts, session.id) ? lessonDrafts[session.id] : undefined;
  if (!draft) {
    return (
      <section className="learning-pane" aria-labelledby="revision-pane-title">
        <div className="eyebrow">QUICK REVISION · EDITORIAL DRAFT</div>
        <h2 id="revision-pane-title">{session.heading}</h2>
        <p className="draft-status">Revision recall points for this session are not available yet.</p>
      </section>
    );
  }
  return <section className="learning-pane" aria-labelledby="revision-pane-title">
    <div className="eyebrow">QUICK REVISION · EDITORIAL DRAFT</div>
    <h2 id="revision-pane-title">{session.heading}</h2>
    <p className="lead">Recall points from this session’s draft lesson. Use Detailed Study for the explanation and references.</p>
    <ul className="learning-points">{draft.takeaways.map(item => <li key={item}>{item}</li>)}</ul>
    <h3>Active recall</h3><p>{draft.recall.question}</p>
    <details key={session.id} className="recall-answer"><summary>Reveal explanation</summary><p>{draft.recall.answer}</p></details>
    <p className="draft-status">Medical review pending. Reading or revealing an answer does not establish mastery.</p>
  </section>;
}
