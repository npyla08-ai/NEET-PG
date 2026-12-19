import type { LessonPrototype, LearningSession } from './prototypeLessons';
import { PlexusLab } from './PlexusLab';
import { HistologyLab } from './HistologyLab';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
export function MedicalLabPane({ prototype, session }: { prototype: LessonPrototype; session: LearningSession }) {
  const { t } = useLanguage();
  const translatedSession = useTranslatedObject(session);
  return <section className="learning-pane" aria-labelledby="lab-pane-title">
    <div className="eyebrow">{t('MEDICAL LAB · REVIEW DRAFT')}</div>
    <h2 id="lab-pane-title">{prototype.medium === 'histology' ? t('Microscopy workspace') : t('Anatomical exploration workspace')}</h2>
    <h3>{translatedSession.heading}</h3>
    {prototype.medium === 'histology' ? <HistologyLab key={session.id} sessionId={session.id} /> : <PlexusLab key={session.id} sessionId={session.id} />}
  </section>;
}
