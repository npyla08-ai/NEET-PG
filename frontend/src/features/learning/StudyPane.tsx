import type { LearningSession } from './prototypeLessons';
import { draftMetadata, getLessonDraft } from './lessonDrafts';
import { MedicalValidationCard } from '../review/MedicalValidationCard';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

export function StudyPane({ session, unitId = 'PROTOTYPE', unitTitle = 'Editorial Lesson' }: { session: LearningSession; unitId?: string; unitTitle?: string }) {
  const { t } = useLanguage();
  const translatedSession = useTranslatedObject(session);
  const rawDraft = getLessonDraft(unitId, session.id);
  const draft = useTranslatedObject(rawDraft);
  if (!draft) {
    return (
      <section className="learning-pane" aria-labelledby="study-pane-title">
        <div className="eyebrow">{t('DETAILED STUDY · EDITORIAL DRAFT')}</div>
        <h2 id="study-pane-title">{translatedSession.heading}</h2>
        <p className="lead">{translatedSession.focus}</p>
        <p className="draft-status">{t('Draft notes for this session are not available yet.')}</p>
      </section>
    );
  }
  return <section className="learning-pane" aria-labelledby="study-pane-title">
    <div className="eyebrow">{t('DETAILED STUDY · EDITORIAL DRAFT')}</div>
    <h2 id="study-pane-title">{translatedSession.heading}</h2>
    <p className="lead">{translatedSession.focus}</p>
    <p className="draft-status">{t('Version')} {draftMetadata.version} · {t(draftMetadata.reviewStatus)}</p>
    <h3>{t('Learning objectives')}</h3><ul className="learning-points">{draft.objectives.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
    {draft.sections.map((section, idx) => <div className="lesson-text" key={idx}><h3>{section.title}</h3><p>{section.text}</p></div>)}
    <h3>{t('Check your understanding')}</h3><p>{draft.recall.question}</p>
    <details key={session.id} className="recall-answer"><summary>{t('Reveal explanation')}</summary><p>{draft.recall.answer}</p></details>
    <h3>{t('Authoring references')}</h3><ul className="lesson-references">{draft.references.map(ref => <li key={ref.url}><a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a></li>)}</ul>
    <p className="draft-status">{t('This is a focused draft, not complete NEET-PG coverage or a medically approved textbook chapter.')}</p>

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
