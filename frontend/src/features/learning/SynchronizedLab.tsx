import type { LessonPrototype, LearningSession } from './prototypeLessons';
import { MedicalLabPane } from './MedicalLabPane';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type Props = {
  prototype: LessonPrototype;
  readingSession: LearningSession;
  manualSessionId: string | null;
  setManualSessionId: (id: string | null) => void;
};

export function SynchronizedLab({ prototype, readingSession, manualSessionId, setManualSessionId }: Props) {
  const { t } = useLanguage();
  const translatedProto = useTranslatedObject(prototype);
  const translatedReading = useTranslatedObject(readingSession);
  const selected = translatedProto.sessions.find(session => session.id === manualSessionId);
  const labSession = selected ?? translatedReading;
  const following = !selected;
  return <aside className="synchronized-lab" aria-label="Medical Lab">
    <div className="lab-sync-controls">
      <p role="status">{following ? t('Following your lesson') : t('Manual lab focus')}: <strong>{labSession.heading}</strong></p>
      <label htmlFor="lab-session">{t('Explore a session independently')}</label>
      <select id="lab-session" value={labSession.id} onChange={event => setManualSessionId(event.target.value)}>
        {translatedProto.sessions.map(session => <option key={session.id} value={session.id}>{session.heading}</option>)}
      </select>
      {!following && <><p>{t('Changing the reading session keeps this lab focus in place.')}</p><button className="learning-control" onClick={() => setManualSessionId(null)}>{t('Follow lesson')}</button></>}
    </div>
    <MedicalLabPane prototype={prototype} session={labSession} />
  </aside>;
}
