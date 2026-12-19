import type { LearningSession } from './prototypeLessons';
import { getLessonDraft } from './lessonDrafts';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
export function RevisionPane({ session, unitId = '' }: { session: LearningSession; unitId?: string }) {
  const { t } = useLanguage();
  const translatedSession = useTranslatedObject(session);
  const draft = useTranslatedObject(getLessonDraft(unitId, session.id));
  if (!draft) {
    return (
      <section className="learning-pane" aria-labelledby="revision-pane-title">
        <div className="eyebrow">{t('QUICK REVISION · EDITORIAL DRAFT')}</div>
        <h2 id="revision-pane-title">{translatedSession.heading}</h2>
        <p className="draft-status">{t('Revision recall points for this session are not available yet.')}</p>
      </section>
    );
  }
  return <section className="learning-pane" aria-labelledby="revision-pane-title">
    <div className="eyebrow">{t('QUICK REVISION · EDITORIAL DRAFT')}</div>
    <h2 id="revision-pane-title">{translatedSession.heading}</h2>
    <p className="lead">{t('Recall points from this session’s draft lesson. Use Detailed Study for the explanation and references.')}</p>
    <ul className="learning-points">{draft.takeaways.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
    <h3>{t('Active recall')}</h3><p>{draft.recall.question}</p>
    <details key={session.id} className="recall-answer"><summary>{t('Reveal explanation')}</summary><p>{draft.recall.answer}</p></details>
    <p className="draft-status">{t('Medical review pending. Reading or revealing an answer does not establish mastery.')}</p>
  </section>;
}
