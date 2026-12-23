import { useEffect, useRef, useState } from 'react';
import { QuickReview } from '../review/QuickReview';
import { navigate, saveStoredSectionFilter } from '../../lib/routes';
import { unitsById, locationFor } from '../../lib/catalog';
import { readLearningPosition, saveLearningPosition, type LearningMode } from '../learning/learningPosition';
import type { FoundationLesson } from './contentLibrary';
import { DiaphragmInteractiveLab } from './DiaphragmInteractiveLab';
import { SectionalSpotterLab, DIAPHRAGM_UNIT, sectionalSessions, pinCount } from './DiaphragmSpotterLab';
import { ClinicalTrianglesInteractiveLab } from './ClinicalTrianglesInteractiveLab';
import { AbdominalLevelsInteractiveLab } from './AbdominalLevelsInteractiveLab';
import { GeneralAnatomyVisual } from './GeneralAnatomyVisual';
import { StandardPositionInteractiveLab } from './StandardPositionInteractiveLab';
import { SagittalPlaneInteractiveLab } from './SagittalPlaneInteractiveLab';
import { NeuraxisInteractiveLab } from './NeuraxisInteractiveLab';
import { JointMovementsInteractiveLab } from './JointMovementsInteractiveLab';
import { SpecialCompoundInteractiveLab } from './SpecialCompoundInteractiveLab';
import { LessonSpotterLab } from './LessonSpotterLab';
import { GeneralAnatomyU01SpotterLab, U01_TOTAL_SPOTTERS_COUNT } from './GeneralAnatomyU01SpotterLab';
import { JointMovementsSpotterLab, U02_TOTAL_SPOTTERS_COUNT } from './JointMovementsSpotterLab';
import { UpperLimbSpotterLab } from './UpperLimbSpotterLab';
import { upperLimbSpotters } from '../learning/upperLimbSpotterData';
import { BedsideScenarioCard } from './BedsideScenarioCard';
import { ClinicalPearlsCard } from './ClinicalPearlsCard';
import { MedicalValidationCard } from '../review/MedicalValidationCard';
import {
  readValidation,
  exportValidationsJson,
  getUnitVerification,
  saveVerifiedUnitRecord,
} from '../review/medicalValidationStorage';
import { verifyUnitPermanently, type PublicCatalog } from '../../services/catalogApi';
import { readLocalStudentProgress, recordSubtopicStudy } from '../progress/progressStorage';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';
import type { AuthSession } from '../auth/authStorage';
import { GuestLockCard } from '../../components/GuestLockNotice';
import { AudioOverviewPanel } from '../audio/AudioOverviewPanel';
import {
  BedsideScenariosPlaceholderPanel,
  SpottersPlaceholderPanel,
} from './TopicFieldPlaceholders';

const totalSectionalPins = Object.values(sectionalSessions).reduce((sum, item) => sum + pinCount(item), 0);

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

type Props = {
  lesson: FoundationLesson;
  onBack?: () => void;
  authSession?: AuthSession;
  catalog?: PublicCatalog;
  onCatalogRefresh?: () => void;
  onOpenLogin?: () => void;
  onRequireAuth?: (feature: string) => void;
};

export function FoundationLessonPage({ lesson, onBack, authSession, catalog, onCatalogRefresh, onOpenLogin, onRequireAuth }: Props) {
  const isAuthenticated = Boolean(authSession?.user);
  const isGuest = !isAuthenticated;
  const isFaculty = authSession?.user?.role === 'faculty';
  const [position, setPosition] = useState(() => readLearningPosition(lesson.unitId, lesson.sessions.map((s) => s.id)));
  const [message, setMessage] = useState('Reading position is saved in this browser; it does not record mastery.');
  const [validationTick, setValidationTick] = useState(0);
  const { t } = useLanguage();
  const translatedLesson = useTranslatedObject(lesson);
  const current = lesson.sessions.find((s) => s.id === position.sessionId) ?? lesson.sessions[0];
  const displayCurrent = translatedLesson.sessions.find((s) => s.id === position.sessionId) ?? translatedLesson.sessions[0];
  const mode = position.mode;
  const isSectionalAnatomy = lesson.unitId === DIAPHRAGM_UNIT;
  const isAbdominalSession = current.id === DIAPHRAGM_UNIT + '-s2';
  const currentSet = sectionalSessions[current.id];
  const spotterButton = useRef<HTMLButtonElement>(null);
  const { chapter, section } = locationFor(unitsById.get(lesson.unitId)!);
  const validatedSessions = validationTick >= 0 ? lesson.sessions.map((s) => readValidation(lesson.unitId, s.id)).filter((v): v is NonNullable<typeof v> => v !== null) : [];
  const validatedCount = validatedSessions.length;
  const liveCatalogStatus = catalog?.units.find((u) => u.id === lesson.unitId)?.status ?? unitsById.get(lesson.unitId)?.status;
  const verification = getUnitVerification(lesson.unitId, liveCatalogStatus, lesson.sessions.length);
  const [permanentSaved, setPermanentSaved] = useState(liveCatalogStatus === 'medically-verified');
  const [savingPermanent, setSavingPermanent] = useState(false);

  const isFullyApproved = permanentSaved || verification.verified;
  const leadReviewer = verification.reviewerName || authSession?.user?.name || validatedSessions[0]?.reviewerName || 'Medical Faculty';
  const leadTitle = verification.reviewerTitle || authSession?.user?.title || validatedSessions[0]?.reviewerTitle || '';
  const [subtopicCompleted, setSubtopicCompleted] = useState(() => {
    const progress = readLocalStudentProgress();
    return progress.study.some(s => s.unitId === lesson.unitId && s.sessionId === current.id && s.completed);
  });

  useEffect(() => {
    if (isGuest) return;
    const saved = recordSubtopicStudy({
      subject: 'Anatomy',
      sectionTitle: section?.title || '',
      unitId: lesson.unitId,
      unitTitle: lesson.title,
      sessionId: current.id,
      sessionTitle: current.heading,
    });
    setSubtopicCompleted(saved.completed);
  }, [lesson.unitId, current.id, isGuest]);

  function handleToggleCompleted() {
    if (isGuest) {
      onRequireAuth?.('save study progress');
      return;
    }
    const updated = recordSubtopicStudy({
      subject: 'Anatomy',
      sectionTitle: section?.title || '',
      unitId: lesson.unitId,
      unitTitle: lesson.title,
      sessionId: current.id,
      sessionTitle: current.heading,
      completed: !subtopicCompleted,
    });
    setSubtopicCompleted(updated.completed);
  }

  async function handleMakePermanent(customReviewer?: string, customTitle?: string) {
    setSavingPermanent(true);
    const reviewer = customReviewer || leadReviewer;
    const title = customTitle ?? leadTitle;
    saveVerifiedUnitRecord(lesson.unitId, reviewer, title);
    setValidationTick((t) => t + 1);
    try {
      await verifyUnitPermanently(lesson.unitId, reviewer, title, `Doctor verified topic ${lesson.title}.`);
      setPermanentSaved(true);
      onCatalogRefresh?.();
    } catch (e) {
      console.error(e);
    } finally {
      setSavingPermanent(false);
    }
  }

  function update(sessionId: string, nextMode: LearningMode = mode) {
    const next = { sessionId, mode: nextMode };
    setPosition(next);
    setMessage(saveLearningPosition(lesson.unitId, next) ? 'Reading position saved in this browser.' : 'Storage is unavailable. This reading position will not survive reload.');
  }

  function openSessionSpotters() {
    update(current.id, 'spotters');
    spotterButton.current?.focus({ preventScroll: true });
    spotterButton.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <main className="main-content foundation-page" id="main">
      <div className="page-back-bar no-print" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        {onBack && (
          <button type="button" className="back-nav-button" onClick={onBack}>
            ← Back
          </button>
        )}
        <button
          className="text-button"
          onClick={() => {
            if (section?.id) saveStoredSectionFilter('library', { sectionId: section.id });
            navigate('/library');
          }}
        >
          Back to Anatomy Library
        </button>
      </div>
      <div className="eyebrow">{section?.title ? t(section.title).toUpperCase() : ''} · {isFaculty ? t('MEDICAL REVIEW WORKSPACE') : t('CLINICAL STUDY MODULE')}</div>
      <h1>{translatedLesson.title}</h1>
      <p className="breadcrumb">
        {section?.title ? t(section.title) : ''} / {chapter?.title ? t(chapter.title) : ''}
      </p>
      {isFullyApproved ? (
        <div className="notice" style={{ background: '#ecfdf5', borderLeftColor: '#10b981', color: '#065f46', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <strong>✅ Medically Verified:</strong> Reviewed and approved by {leadReviewer}{leadTitle ? ` (${leadTitle})` : ''}.
          </div>
          {isFaculty && !permanentSaved && (
            <button
              type="button"
              className="primary-action"
              onClick={() => handleMakePermanent()}
              disabled={savingPermanent}
              style={{ background: '#059669', borderColor: '#059669', fontSize: '12px', padding: '6px 12px', borderRadius: '6px' }}
            >
              {savingPermanent ? 'Saving...' : '💾 Save Verified Status'}
            </button>
          )}
        </div>
      ) : isFaculty ? (
        <div className="notice" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <strong>Faculty Review Mode:</strong> {validatedCount}/{lesson.sessions.length} subtopics checked. Mark subtopics below or verify the whole topic for students.
          </div>
          <button
            type="button"
            className="primary-action"
            onClick={() => handleMakePermanent(authSession?.user?.name || leadReviewer, authSession?.user?.title || leadTitle)}
            disabled={savingPermanent}
            style={{ background: '#059669', borderColor: '#059669', fontSize: '12px', padding: '7px 12px', borderRadius: '6px' }}
          >
            {savingPermanent ? 'Marking...' : '✅ Mark Topic Verified'}
          </button>
        </div>
      ) : null}
      <div className="practice-actions no-print content-actions">
        <button
          className="learning-control"
          onClick={() =>
            isGuest
              ? onRequireAuth
                ? onRequireAuth('practice MCQs')
                : navigate('/login')
              : navigate(`/mcqs/${lesson.unitId}`)
          }
        >
          {isGuest ? '🔒 Practice MCQs' : 'Practice MCQs'}
        </button>
        <button
          className="learning-control"
          onClick={() =>
            isGuest
              ? onRequireAuth
                ? onRequireAuth('practice flashcards')
                : navigate('/login')
              : navigate(`/flashcards/${lesson.unitId}`)
          }
        >
          {isGuest ? '🔒 Practice flashcards' : 'Practice flashcards'}
        </button>
        {isFaculty && (
          <button className="learning-control" onClick={() => exportValidationsJson(lesson.unitId, lesson.title)} title="Export Doctor's Sign-Off Report">
            🩺 Export Medical Sign-Off ({validatedCount}/{lesson.sessions.length})
          </button>
        )}
        <button className="learning-control" onClick={() => update(lesson.sessions[0].id, 'study')}>
          Restart this lesson
        </button>
      </div>

      {isFaculty && (
        <QuickReview unitId={lesson.unitId} title={lesson.title} sessionId={current.id} sessionTitle={current.heading} mode={mode} />
      )}
      <p className="no-print" role="status">
        {message}
      </p>

      <div className="no-print">
        <nav className="learning-tabs" aria-label="Learning modes">
          <button aria-pressed={mode === 'study'} className={mode === 'study' ? 'selected' : ''} onClick={() => update(current.id, 'study')}>
            📖 {t('Detailed Study')}
          </button>
          <button ref={spotterButton} aria-pressed={mode === 'spotters'} className={mode === 'spotters' ? 'selected' : ''} onClick={() => update(current.id, 'spotters')}>
            {isGuest ? '🔒 ' : '🎯 '}{t('Visual Spotters (OSPE)')}
            {isSectionalAnatomy ? ` · ${totalSectionalPins} ${t('pins total')}` : lesson.spotterSet
              ? ` (${lesson.unitId === 'ANAT-S02-C02-U01' ? upperLimbSpotters.length : lesson.unitId === 'ANAT-S01-C01-U01' ? U01_TOTAL_SPOTTERS_COUNT : lesson.unitId === 'ANAT-S01-C01-U02' ? U02_TOTAL_SPOTTERS_COUNT : lesson.spotterSet.stations.length})`
              : ''}
          </button>
          <button aria-pressed={mode === 'scenarios'} className={mode === 'scenarios' ? 'selected' : ''} onClick={() => update(current.id, 'scenarios')}>
            {isGuest ? '🔒 ' : '🩺 '}{t('Bedside Scenarios')}
            {lesson.bedsideScenarios?.length ? ` (${lesson.bedsideScenarios.length})` : ''}
          </button>
          <button aria-pressed={mode === 'revision'} className={mode === 'revision' ? 'selected' : ''} onClick={() => update(current.id, 'revision')}>
            ⚡ {t('Quick Revision')}
          </button>
          <button aria-pressed={mode === 'audio'} className={mode === 'audio' ? 'selected' : ''} onClick={() => update(current.id, 'audio')}>
            {isGuest ? '🔒 ' : '🎧 '}{t('Audio Overview')}
          </button>
        </nav>

        {(mode === 'study' || (isSectionalAnatomy && mode === 'spotters')) && (
          <div className={isSectionalAnatomy ? 'foundation-layout sectional-layout' : 'foundation-layout'}>
            {isSectionalAnatomy && mode === 'spotters' && (
              <p className="sectional-guidance" role="status">
                {t('Choose a session to switch spotters.')}
              </p>
            )}
            <nav className="session-sidebar" aria-label="Lesson sessions">
              {isFaculty && mode === 'study' && (
                <div style={{ padding: '4px 6px 12px', borderBottom: '1px solid var(--border)', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink)' }}>🩺 Medical Review</span>
                    <span style={{ fontSize: '11px', fontWeight: 750, color: validatedCount === lesson.sessions.length ? '#059669' : 'var(--muted)' }}>
                      {validatedCount}/{lesson.sessions.length} Verified
                    </span>
                  </div>
                  <div style={{ height: '4px', width: '100%', background: 'var(--surface-soft)', borderRadius: '2px', overflow: 'hidden', margin: '6px 0 8px' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${(validatedCount / Math.max(1, lesson.sessions.length)) * 100}%`,
                        background: '#10b981',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                  {validatedCount > 0 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => exportValidationsJson(lesson.unitId, lesson.title)}
                      style={{ fontSize: '11px', padding: 0, textDecoration: 'underline', color: 'var(--accent)', cursor: 'pointer' }}
                    >
                      📥 Download Report (.json)
                    </button>
                  )}
                </div>
              )}
              {translatedLesson.sessions.map((s, i) => {
                const val = isFaculty ? readValidation(lesson.unitId, s.id) : null;
                const set = sectionalSessions[s.id];
                return (
                  <button
                    key={s.id}
                    className={`session-button ${current.id === s.id ? 'selected' : ''}`}
                    aria-current={current.id === s.id ? 'step' : undefined}
                    onClick={() => update(s.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span>{t('Session')} {i + 1}</span>
                      {isFaculty && val?.isPerfect && (
                        <span style={{ fontSize: '10px', color: '#047857', background: '#d1fae5', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          ✓ Perfect
                        </span>
                      )}
                      {isFaculty && val && !val.isPerfect && (
                        <span style={{ fontSize: '10px', color: '#b45309', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          ✎ Notes
                        </span>
                      )}
                    </div>
                    <strong>{mode === 'study' && s.id === DIAPHRAGM_UNIT + '-s1' ? 'Neck & thorax · C3–T12' : set?.title ?? s.heading}</strong>
                    {set && <span className="sectional-count">{pinCount(set)} spotter pins</span>}
                  </button>
                );
              })}
            </nav>
            {mode === 'study' && <section className="learning-pane">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h2 style={{ margin: '6px 0' }}>{displayCurrent.heading}</h2>
                {isAuthenticated && (
                  <button
                    type="button"
                    className={subtopicCompleted ? 'primary-action learning-control' : 'learning-control'}
                    onClick={handleToggleCompleted}
                    style={{
                      fontSize: '12px',
                      padding: '6px 12px',
                      background: subtopicCompleted ? '#059669' : undefined,
                      borderColor: subtopicCompleted ? '#059669' : undefined,
                      color: subtopicCompleted ? '#ffffff' : undefined,
                      fontWeight: 700,
                    }}
                  >
                    {subtopicCompleted ? `✓ ${t('Subtopic Completed')}` : `○ ${t('Mark Subtopic Completed')}`}
                  </button>
                )}
              </div>
              <p className="lesson-objective-box">
                <strong>{t('Objective')}:</strong> {displayCurrent.objective}
              </p>
              <p className="lesson-prose" style={{ lineHeight: 1.72, fontSize: '15.5px' }}>
                {renderInlineBold(displayCurrent.text)}
              </p>

              {current.id === DIAPHRAGM_UNIT + '-s1' && <DiaphragmInteractiveLab key={current.id} onSpotters={openSessionSpotters} />}
              {isAbdominalSession && <AbdominalLevelsInteractiveLab onSpotters={openSessionSpotters} />}
              {current.id === DIAPHRAGM_UNIT + '-s3' && <ClinicalTrianglesInteractiveLab onSpotters={openSessionSpotters} />}

              {displayCurrent.keyPoints && displayCurrent.keyPoints.length > 0 && (
                <div className="lesson-keypoints-card">
                  <h3>{t('Key Anatomical Concepts')}</h3>
                  <ul className="learning-points">
                    {displayCurrent.keyPoints.map((pt) => (
                      <li key={pt}>{renderInlineBold(pt)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {displayCurrent.table && (
                <div className="lesson-table-wrap">
                  {displayCurrent.table.caption && <div className="lesson-table-caption">{displayCurrent.table.caption}</div>}
                  <table className="lesson-comparison-table">
                    <thead>
                      <tr>
                        {displayCurrent.table.headers.map((h) => (
                          <th key={h} scope="col">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {displayCurrent.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>{cIdx === 0 ? <strong>{cell}</strong> : cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {(displayCurrent.clinicalCorrelation || displayCurrent.highYieldTrap) && (
                <div className="lesson-callouts-grid">
                  {displayCurrent.clinicalCorrelation && (
                    <div className="lesson-callout clinical">
                      <span className="callout-eyebrow">🩺 {t('CLINICAL CORRELATION')}</span>
                      <p>{renderInlineBold(displayCurrent.clinicalCorrelation)}</p>
                    </div>
                  )}
                  {displayCurrent.highYieldTrap && (
                    <div className="lesson-callout trap">
                      <span className="callout-eyebrow">⚠️ {t('NEET-PG EXAM TRAP')}</span>
                      <p>{renderInlineBold(displayCurrent.highYieldTrap)}</p>
                    </div>
                  )}
                </div>
              )}

              {current.id === 'ANAT-S01-C01-U01-s1' ? (
                <StandardPositionInteractiveLab />
              ) : (
                <>
                  {current.id === 'ANAT-S01-C01-U01-s2' && <SagittalPlaneInteractiveLab />}
                  {current.id === 'ANAT-S01-C01-U01-s3' && <NeuraxisInteractiveLab />}
                  {current.id === 'ANAT-S01-C01-U02-s1' && <JointMovementsInteractiveLab />}
                  {current.id === 'ANAT-S01-C01-U02-s2' && <SpecialCompoundInteractiveLab />}
                  {lesson.unitId.startsWith('ANAT-S01-') && !isSectionalAnatomy &&
                    current.id !== 'ANAT-S01-C01-U02-s1' &&
                    current.id !== 'ANAT-S01-C01-U02-s2' && (
                    <GeneralAnatomyVisual unitId={lesson.unitId} sessionId={current.id} />
                  )}
                </>
              )}
              {translatedLesson.clinicalPearls && translatedLesson.clinicalPearls.length > 0 && (
                <ClinicalPearlsCard pearls={translatedLesson.clinicalPearls} />
              )}

              {/* Medical Expert Validation Box — strictly visible only to Medical Reviewer / Faculty accounts */}
              {isFaculty && (
                <MedicalValidationCard
                  key={`${lesson.unitId}-${current.id}`}
                  unitId={lesson.unitId}
                  unitTitle={lesson.title}
                  sessionId={current.id}
                  sessionHeading={current.heading}
                  onValidationChange={() => {
                    setValidationTick((t) => t + 1);
                    const nowAllValid = lesson.sessions.every((s) => readValidation(lesson.unitId, s.id)?.isPerfect);
                    if (nowAllValid) {
                      void handleMakePermanent(authSession?.user?.name || leadReviewer, authSession?.user?.title || leadTitle);
                    }
                  }}
                />
              )}
            </section>}
          </div>
        )}

        {mode === 'spotters' && (
          isGuest ? (
            <section className="learning-pane" aria-label="Visual Spotters locked">
              <GuestLockCard
                title="Visual Spotters (OSPE) Require Sign In"
                description="Interactive OSPE image spotters, pinned anatomical landmarks, and timed spotter questions are restricted in Guest Mode. Sign in or create a free Student account to access Visual Spotters."
                onSignIn={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
              />
            </section>
          ) : currentSet ? (
            <section className="learning-pane abdominal-spotters" aria-label="Practical exam spotter stations">
              <SectionalSpotterLab key={current.id + authSession!.user!.id} userId={authSession!.user!.id} sessionId={current.id} />
            </section>
          ) : lesson.unitId === 'ANAT-S01-C01-U01' && translatedLesson.spotterSet ? (
            <section className="learning-pane" style={{ padding: 0, overflow: 'hidden' }} aria-label="Practical exam spotter stations">
              <GeneralAnatomyU01SpotterLab
                unitId={lesson.unitId}
                unitTitle={translatedLesson.title}
                sessionId={current.id}
                spotterSet={translatedLesson.spotterSet}
              />
            </section>
          ) : lesson.unitId === 'ANAT-S01-C01-U02' && translatedLesson.spotterSet ? (
            <section className="learning-pane" style={{ padding: 0, overflow: 'hidden' }} aria-label="Practical exam spotter stations">
              <JointMovementsSpotterLab
                unitId={lesson.unitId}
                unitTitle={translatedLesson.title}
                sessionId={current.id}
                spotterSet={translatedLesson.spotterSet}
              />
            </section>
          ) : lesson.unitId === 'ANAT-S02-C02-U01' && translatedLesson.spotterSet ? (
            <section className="learning-pane" style={{ padding: 0, overflow: 'hidden' }} aria-label="Practical exam spotter stations">
              <UpperLimbSpotterLab />
            </section>
          ) : translatedLesson.spotterSet && translatedLesson.spotterSet.stations.length > 0 ? (
            <section className="learning-pane" style={{ padding: 0, overflow: 'hidden' }} aria-label="Practical exam spotter stations">
              <LessonSpotterLab unitId={lesson.unitId} unitTitle={translatedLesson.title} spotterSet={translatedLesson.spotterSet} />
            </section>
          ) : (
            <section className="learning-pane" aria-label="Practical exam spotter template">
              <SpottersPlaceholderPanel unitId={lesson.unitId} unitTitle={lesson.title} />
            </section>
          )
        )}

        {mode === 'scenarios' && (
          isGuest ? (
            <section className="learning-pane" aria-label="Bedside clinical scenarios locked">
              <GuestLockCard
                title="Bedside Scenarios Require Sign In"
                description="Clinical vignettes, examination sign challenges, and differential mechanism reveals are restricted in Guest Mode. Sign in or create a free Student account to access Bedside Scenarios."
                onSignIn={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
              />
            </section>
          ) : translatedLesson.bedsideScenarios && translatedLesson.bedsideScenarios.length > 0 ? (
            <section className="learning-pane" aria-label="Bedside clinical cases">
              <h2>{t('Bedside Clinical Scenarios & Examination Signs')}</h2>
              <p className="muted" style={{ margin: '4px 0 16px' }}>
                {t('Case-based problem solving linking living anatomy, surgical exposures, and physical examination findings.')}
              </p>
              {translatedLesson.bedsideScenarios.map((sc, idx) => (
                <BedsideScenarioCard key={sc.id} scenario={sc} index={idx} />
              ))}
            </section>
          ) : (
            <section className="learning-pane" aria-label="Bedside clinical scenarios template">
              <BedsideScenariosPlaceholderPanel unitId={lesson.unitId} unitTitle={lesson.title} />
            </section>
          )
        )}

        {mode === 'revision' && (
          <section className="learning-pane">
            <h2>{t('Quick Revision & High-Yield Takeaways')}</h2>
            <ul className="learning-points">
              {translatedLesson.takeaways.map((tk) => (
                <li key={tk}>{tk}</li>
              ))}
            </ul>
            <p className="muted small">{t('These points summarize key high-frequency exam concepts; they do not replace detailed dissection study.')}</p>
          </section>
        )}

        {mode === 'audio' && (
          <AudioOverviewPanel
            unitId={lesson.unitId}
            title={lesson.title}
            contextText={[
              ...lesson.sessions.map((s) => `${s.heading} — Objective: ${s.objective}\n${s.text}`),
              ...(lesson.clinicalPearls
                ? lesson.clinicalPearls.map((p) => `Clinical Pearl (${p.title}): ${p.summary}`)
                : []),
              `Key Takeaways:\n${lesson.takeaways.join('\n')}`,
            ].join('\n\n')}
            isGuest={isGuest}
            isFaculty={isFaculty}
            onOpenLogin={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
          />
        )}

        <section className="learning-pane recall-section" style={{ minHeight: 'auto', padding: '24px 28px', marginTop: '20px' }}>
          <h2 style={{ marginTop: 0 }}>{t('Check your understanding')}</h2>
          <p style={{ fontSize: '15px', fontWeight: 600 }}>{translatedLesson.recall.question}</p>
          <details key={lesson.unitId} className="recall-answer" style={{ marginTop: '10px' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>{t('Reveal explanation')}</summary>
            <p style={{ marginTop: '8px', lineHeight: 1.6 }}>{translatedLesson.recall.answer}</p>
          </details>
        </section>
      </div>

      <div className="print-only">
        {lesson.sessions.map((s) => (
          <section key={s.id}>
            <h2>{s.heading}</h2>
            <p>
              <strong>Objective:</strong> {s.objective}
            </p>
            <p>{s.text}</p>
            {s.keyPoints && s.keyPoints.length > 0 && (
              <ul>
                {s.keyPoints.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            )}
            {s.clinicalCorrelation && (
              <p><strong>Clinical correlation:</strong> {s.clinicalCorrelation}</p>
            )}
            {s.highYieldTrap && (
              <p><strong>Exam trap:</strong> {s.highYieldTrap}</p>
            )}
          </section>
        ))}

        {isAuthenticated && lesson.spotterSet && (
          <section>
            <h2>Practical Spotter Stations (OSPE)</h2>
            {lesson.unitId === 'ANAT-S02-C02-U01'
              ? upperLimbSpotters.map((st, idx) => (
                  <div key={st.id} style={{ marginBottom: '16px' }}>
                    <h3>
                      Spotter {st.id} ({idx + 1}/{upperLimbSpotters.length}): {st.name}
                    </h3>
                    <p>
                      <strong>Region:</strong> {st.region} ({st.kind})
                    </p>
                    <p>
                      <strong>Question:</strong> {st.question}
                    </p>
                    <p>
                      <strong>Identification & Answer:</strong> {st.answer}
                    </p>
                    <p>
                      <strong>Exam Tip:</strong> {st.tip}
                    </p>
                  </div>
                ))
              : lesson.spotterSet.stations.map((st) => (
                  <div key={st.stationNumber} style={{ marginBottom: '16px' }}>
                    <h3>
                      Station {st.stationNumber} (Pin {st.pinId}): {st.identification}
                    </h3>
                    <p><strong>Prompt:</strong> {st.prompt}</p>
                    <p><strong>Key Features:</strong> {st.keyFeatures.join(' · ')}</p>
                    <p><strong>Viva:</strong> {st.clinicalQuestion} — {st.clinicalAnswer}</p>
                    <p><strong>Exam Pearl:</strong> {st.examPearl}</p>
                  </div>
                ))}
          </section>
        )}

        {isAuthenticated && lesson.bedsideScenarios && (
          <section>
            <h2>Bedside Clinical Scenarios</h2>
            {lesson.bedsideScenarios.map((sc, i) => (
              <div key={sc.id} style={{ marginBottom: '16px' }}>
                <h3>
                  Case {i + 1}: {sc.title}
                </h3>
                <p>
                  <strong>Vignette:</strong> {sc.vignette}
                </p>
                <p>
                  <strong>Presentation:</strong> {sc.presentation}
                </p>
                <p>
                  <strong>Findings:</strong> {sc.examinationFindings}
                </p>
                <p>
                  <strong>Mechanism:</strong> {sc.anatomicalMechanism}
                </p>
                <p>
                  <strong>Pitfall:</strong> {sc.clinicalPitfall}
                </p>
              </div>
            ))}
          </section>
        )}

        <h2>Quick Revision</h2>
        <ul>
          {lesson.takeaways.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h2>Recall and explanation</h2>
        <p>{lesson.recall.question}</p>
        <p>{lesson.recall.answer}</p>
      </div>

      <section className="learning-pane references-section" style={{ minHeight: 'auto', padding: '24px 28px', marginTop: '20px' }}>
        <h2 style={{ marginTop: 0 }}>References</h2>
        <ul className="lesson-references">
          {lesson.references.map((ref) => (
            <li key={ref.url}>
              <a href={ref.url} target="_blank" rel="noreferrer">
                {ref.title}
              </a>
              <span className="print-only reference-url">{ref.url}</span>
              <span className="muted small"> · Consulted {ref.accessedOn}</span>
            </li>
          ))}
        </ul>
        <h2>Coverage and review notes</h2>
        <p>
          {lesson.candidateCompetencies.length
            ? `Candidate links: ${lesson.candidateCompetencies.join(', ')}. These have not been verified as complete coverage.`
            : 'Competency mapping has not yet been established for this draft.'}
        </p>
        <ul>
          {lesson.coverageGaps.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        {isFullyApproved ? (
          <p style={{ color: '#047857', fontWeight: 700, background: '#d1fae5', padding: '8px 12px', borderRadius: '6px', border: '1px solid #10b981' }}>
            ✅ Medically verified by {leadReviewer} {leadTitle ? `(${leadTitle})` : ''}.
          </p>
        ) : isFaculty ? (
          <p style={{ color: 'var(--muted)' }}>
            Medical review currently in progress ({validatedCount}/{lesson.sessions.length} sessions verified).
          </p>
        ) : null}
      </section>
    </main>
  );
}

