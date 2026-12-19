import { BackButton } from '../components/BackButton';
import { HIGH_YIELD_SUBJECT_MODULES } from '../features/practice/medicalCurriculum';
import { useLanguage, useTranslatedObject } from '../features/i18n/translationContext';
import { catalog } from '../lib/catalog';
import { navigate } from '../lib/routes';
import { STUDY_YEARS, getSubjectModuleCount, getYearStats, studyYearsById } from '../lib/studyYears';

type HomeProps = {
  savedCount: number;
  recentCount: number;
  isGuest?: boolean;
  onOpenLogin?: () => void;
};

export function DashboardPage({ isGuest = false, onOpenLogin }: HomeProps) {
  const { t } = useLanguage();
  const translatedYears = useTranslatedObject(STUDY_YEARS);

  return (
    <main className="main-content" id="main">
      <div className="eyebrow">{t('NEET-PG · MBBS STUDY YEARS')}</div>
      <h1>{t('Which year do you want to study?')}</h1>
      <p className="lead">
        {t('Choose your MBBS year to open your subject learning workspace, syllabus topics, and NEET-PG practice modules.')}
      </p>

      {isGuest && (
        <div
          className="notice"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}
        >
          <div>
            <strong>{t('Guest Preview Mode:')}</strong> {t('Browse years and preview Detailed Study notes. Sign in to save lessons and unlock MCQs, Flashcards, Visual Spotters, Bedside Scenarios, and Progress tracking.')}
          </div>
          {onOpenLogin && (
            <button
              type="button"
              className="primary-action learning-control"
              style={{ background: 'var(--accent)', color: 'var(--surface)', borderColor: 'var(--accent)', fontWeight: 700 }}
              onClick={onOpenLogin}
            >
              {t('Sign In / Create Account')}
            </button>
          )}
        </div>
      )}

      <section className="year-grid" aria-label="Select MBBS year of study">
        {translatedYears.map((year, idx) => {
          const rawYear = STUDY_YEARS[idx] ?? year;
          const stats = getYearStats(rawYear);
          return (
            <button
              key={rawYear.id}
              type="button"
              className="year-card"
              onClick={() => navigate(`/year/${rawYear.id}`)}
            >
              <div className="year-card-top">
                <span className="year-badge">0{idx + 1}</span>
                <span className="year-phase">{year.phaseLabel}</span>
              </div>
              <h2>{year.ordinalLabel}</h2>
              <p className="year-subtitle">{year.subtitle}</p>
              <p className="year-desc">{year.description}</p>
              <div className="year-subject-pills">
                {year.subjects.slice(0, 4).map((subj, sIdx) => (
                  <span key={`${rawYear.id}-${sIdx}`} className="year-subject-pill">
                    {subj}
                  </span>
                ))}
                {year.subjects.length > 4 && (
                  <span className="year-subject-pill muted-pill">+{year.subjects.length - 4} {t('more')}</span>
                )}
              </div>
              <div className="year-card-footer">
                <span>
                  {stats.subjectCount} {t(stats.subjectCount === 1 ? 'subject' : 'subjects')} · {stats.moduleCount} {t('topics')}
                </span>
                <span className="year-open-link">{t('Open')} {year.ordinalLabel} →</span>
              </div>
            </button>
          );
        })}
      </section>
    </main>
  );
}

type YearWorkspaceProps = {
  yearId: string | null | undefined;
  savedCount: number;
  recentCount: number;
  isGuest?: boolean;
  onOpenLogin?: () => void;
  onRequireAuth?: (feature: string) => void;
  onBack?: () => void;
};

export function YearWorkspacePage({
  yearId,
  savedCount,
  recentCount,
  isGuest = false,
  onOpenLogin,
  onRequireAuth,
  onBack,
}: YearWorkspaceProps) {
  const { t } = useLanguage();
  const rawYear = studyYearsById.get(yearId || '1') ?? STUDY_YEARS[0];
  const year = useTranslatedObject(rawYear);
  const translatedSections = useTranslatedObject(catalog.sections);
  const translatedModules = useTranslatedObject(HIGH_YIELD_SUBJECT_MODULES);
  const isFirstYear = rawYear.id === '1';
  const yearStats = getYearStats(rawYear);

  function openSubjectPractice(kind: 'mcqs' | 'flashcards', subject: string) {
    if (isGuest) {
      if (onRequireAuth) {
        onRequireAuth(kind === 'mcqs' ? 'practice MCQs' : 'practice flashcards');
      } else if (onOpenLogin) {
        onOpenLogin();
      } else {
        navigate('/login');
      }
      return;
    }
    navigate(`/${kind}/subject/${encodeURIComponent(subject)}`);
  }

  return (
    <main className="main-content" id="main">
      {onBack && <BackButton onBack={() => navigate('/')} label={`← ${t('All Years')}`} />}
      <div className="eyebrow">
        {year.ordinalLabel.toUpperCase()} · {year.phaseLabel}
      </div>
      <h1>{t('Your medical learning workspace')}</h1>
      <p className="lead">
        {year.ordinalLabel} {t('MBBS workspace')} — {year.description}
      </p>

      {isGuest && (
        <div
          className="notice"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}
        >
          <div>
            <strong>{t('Guest Preview Mode:')}</strong> {t('You can browse the syllabus and read Detailed Study previews. Sign in to save lessons and unlock MCQs, Flashcards, Visual Spotters, and Bedside Scenarios.')}
          </div>
          {onOpenLogin && (
            <button
              type="button"
              className="primary-action learning-control"
              style={{ background: 'var(--accent)', color: 'var(--surface)', borderColor: 'var(--accent)', fontWeight: 700 }}
              onClick={onOpenLogin}
            >
              {t('Sign In / Create Account')}
            </button>
          )}
        </div>
      )}

      {isFirstYear ? (
        <div className="stat-row">
          <div className="stat">
            <strong>{catalog.sections.length}</strong>
            <span>{t('Sections')}</span>
          </div>
          <div className="stat">
            <strong>{catalog.chapters.length}</strong>
            <span>{t('Chapters')}</span>
          </div>
          <div className="stat">
            <strong>{catalog.units.length}</strong>
            <span>{t('Planned units')}</span>
          </div>
          <div className="stat">
            <strong>{isGuest ? '🔒' : savedCount}</strong>
            <span>{isGuest ? t('Saved (Sign in)') : t('Saved')}</span>
          </div>
        </div>
      ) : (
        <div className="stat-row">
          <div className="stat">
            <strong>{yearStats.subjectCount}</strong>
            <span>{t('Subjects')}</span>
          </div>
          <div className="stat">
            <strong>{yearStats.moduleCount}</strong>
            <span>{t('High-yield topics')}</span>
          </div>
          <div className="stat">
            <strong>{t('MCQs & Cards')}</strong>
            <span>{t('Active recall')}</span>
          </div>
          <div className="stat">
            <strong>{isGuest ? '🔒' : savedCount}</strong>
            <span>{isGuest ? t('Saved (Sign in)') : t('Saved')}</span>
          </div>
        </div>
      )}

      <div className="home-actions">
        {isFirstYear ? (
          <button type="button" className="primary-action" onClick={() => navigate('/anatomy')}>
            {t('Browse Anatomy syllabus')} →
          </button>
        ) : (
          <button
            type="button"
            className="primary-action"
            onClick={() => openSubjectPractice('mcqs', rawYear.subjects[0])}
          >
            {isGuest ? `🔒 ${t('Practice')} ${year.subjects[0]} ${t('MCQs')}` : `${t('Practice')} ${year.subjects[0]} ${t('MCQs')} →`}
          </button>
        )}
        <button type="button" className="secondary-action" onClick={() => navigate('/saved')}>
          {isGuest ? `🔒 ${t('Saved topics (Sign in)')}` : `${t('View saved topics')} (${savedCount})`}
        </button>
        <button type="button" className="secondary-action" onClick={() => navigate('/recent')}>
          {t('Recently viewed')} ({recentCount})
        </button>
      </div>

      <h2 style={{ marginTop: '28px', marginBottom: '14px' }}>{year.ordinalLabel} {t('Subjects')}</h2>
      <div className="year-subject-grid">
        {year.subjects.map((subject, subjIdx) => {
          const rawSubject = rawYear.subjects[subjIdx] ?? subject;
          const moduleCount = getSubjectModuleCount(rawSubject);
          const sampleModules =
            rawSubject === 'Anatomy'
              ? translatedSections.slice(0, 4).map((s) => s.title)
              : (translatedModules[rawSubject] ?? []).slice(0, 3);
          return (
            <article key={rawSubject} className="year-subject-card">
              <div className="year-subject-header">
                <h3>{subject}</h3>
                <span className="results-count">{moduleCount} {t('topics')}</span>
              </div>
              {sampleModules.length > 0 && (
                <ul className="year-subject-topics">
                  {sampleModules.map((topic, tIdx) => (
                    <li key={tIdx}>{topic}</li>
                  ))}
                </ul>
              )}
              <div className="year-subject-actions">
                {rawSubject === 'Anatomy' && (
                  <button
                    type="button"
                    className="primary-action learning-control"
                    onClick={() => navigate('/anatomy')}
                  >
                    {t('Open Syllabus')} →
                  </button>
                )}
                <button
                  type="button"
                  className={rawSubject === 'Anatomy' ? 'secondary-action learning-control' : 'primary-action learning-control'}
                  onClick={() => openSubjectPractice('mcqs', rawSubject)}
                >
                  {isGuest ? `🔒 ${t('MCQs')}` : t('Practice MCQs')}
                </button>
                <button
                  type="button"
                  className="secondary-action learning-control"
                  onClick={() => openSubjectPractice('flashcards', rawSubject)}
                >
                  {isGuest ? `🔒 ${t('Flashcards')}` : t('Flashcards')}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
