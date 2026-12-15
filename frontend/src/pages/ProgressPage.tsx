import { useEffect, useMemo, useState } from 'react';
import { BackButton } from '../components/BackButton';
import { GuestLockCard } from '../components/GuestLockNotice';
import { readAuthSession } from '../features/auth/authStorage';
import {
  buildSubjectBreakdown,
  clearStudentProgress,
  clearSyncWarning,
  fetchAndSyncProgress,
  getActiveStudentKey,
  getLastSyncWarning,
  readLocalStudentProgress,
  type QuizAttemptRecord,
  type StudentProgressData,
  type SubjectBreakdown,
} from '../features/progress/progressStorage';
import { navigate } from '../lib/routes';

type Props = {
  onBack?: () => void;
  isGuest?: boolean;
  onOpenLogin?: () => void;
};

function ScoreTrendChart({ quizzes }: { quizzes: QuizAttemptRecord[] }) {
  const answered = quizzes.filter((q) => q.answeredQuestions > 0);
  if (answered.length === 0) return null;

  const width = 680;
  const height = 210;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = answered.map((q, idx) => {
    const x = answered.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (answered.length - 1)) * plotW;
    const y = padTop + plotH - (Math.max(0, Math.min(100, q.percentage)) / 100) * plotH;
    return { x, y, q, idx };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="progress-chart-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px' }}>Marks Improvement Over Time</h3>
          <p className="muted small" style={{ margin: '2px 0 0' }}>
            Tracking percentage score across your last {answered.length} {answered.length === 1 ? 'quiz' : 'quizzes'}
          </p>
        </div>
        {answered.length >= 2 && (
          <span
            className="progress-delta-pill"
            data-positive={answered[answered.length - 1].percentage >= answered[0].percentage}
          >
            {answered[answered.length - 1].percentage >= answered[0].percentage ? '▲' : '▼'}{' '}
            {Math.round((answered[answered.length - 1].percentage - answered[0].percentage) * 10) / 10}% overall change
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Quiz score percentage trend chart"
        style={{ width: '100%', maxWidth: '720px', height: 'auto', display: 'block' }}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
                {tick}%
              </text>
            </g>
          );
        })}

        {points.length >= 2 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {points.map(({ x, y, q, idx }) => (
          <g key={q.id}>
            <circle cx={x} cy={y} r="6" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2.5">
              <title>{`Quiz #${idx + 1}: ${q.subject} / ${q.subtopic} — ${q.correctAnswers}/${q.answeredQuestions} (${q.percentage}%)`}</title>
            </circle>
            <text x={x} y={y - 11} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">
              {Math.round(q.percentage)}%
            </text>
            <text x={x} y={height - 10} textAnchor="middle" fontSize="10" fill="var(--muted)">
              Q{idx + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ProgressPage({ onBack, isGuest: isGuestProp, onOpenLogin }: Props) {
  const auth = readAuthSession();
  const isGuest = isGuestProp ?? !auth.user;
  const studentKey = getActiveStudentKey();
  const [progress, setProgress] = useState<StudentProgressData>(() =>
    isGuest ? { studentKey: 'guest', study: [], quizzes: [] } : readLocalStudentProgress(studentKey)
  );
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'subjects' | 'quizzes'>('subjects');
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [syncError, setSyncError] = useState<string>(() => getLastSyncWarning());

  useEffect(() => {
    if (isGuest) return;
    let active = true;
    fetchAndSyncProgress(studentKey).then((synced) => {
      if (active) {
        setProgress(synced);
        setSyncError(getLastSyncWarning());
      }
    });
    const onStorage = () => {
      if (active) {
        setProgress(readLocalStudentProgress(studentKey));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }, [studentKey, isGuest]);

  const breakdown: SubjectBreakdown[] = useMemo(() => buildSubjectBreakdown(progress), [progress]);

  const visibleSubjects = useMemo(
    () => (selectedSubject === 'all' ? breakdown : breakdown.filter((s) => s.subject === selectedSubject)),
    [breakdown, selectedSubject]
  );

  const visibleQuizzes = useMemo(() => {
    const list = progress.quizzes.filter((q) => q.answeredQuestions > 0);
    return selectedSubject === 'all' ? list : list.filter((q) => q.subject === selectedSubject);
  }, [progress.quizzes, selectedSubject]);

  // Overall stats
  const totalAnswered = visibleQuizzes.reduce((sum, q) => sum + q.answeredQuestions, 0);
  const totalCorrect = visibleQuizzes.reduce((sum, q) => sum + q.correctAnswers, 0);
  const overallAverage = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 1000) / 10 : null;
  const totalSubtopicsStudied = visibleSubjects.reduce((sum, s) => sum + s.subtopicsStudied, 0);
  const totalSubtopicsCompleted = visibleSubjects.reduce((sum, s) => sum + s.subtopicsCompleted, 0);

  const overallTrend =
    visibleQuizzes.length >= 2
      ? Math.round((visibleQuizzes[visibleQuizzes.length - 1].percentage - visibleQuizzes[0].percentage) * 10) / 10
      : null;

  function isExpanded(subjectName: string, index: number): boolean {
    if (selectedSubject !== 'all') return true;
    if (expandedSubjects[subjectName] !== undefined) return expandedSubjects[subjectName];
    return index === 0;
  }

  function toggleSubjectCard(subjectName: string, currentExpanded: boolean) {
    setExpandedSubjects((prev) => ({ ...prev, [subjectName]: !currentExpanded }));
  }

  async function handleClear() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    const cleared = await clearStudentProgress(studentKey);
    if (cleared) {
      clearSyncWarning();
      setSyncError('');
      setProgress({ studentKey, study: [], quizzes: [] });
    } else {
      setSyncError(getLastSyncWarning() || 'Unable to clear server progress right now.');
    }
    setConfirmClear(false);
  }

  const hasAnyData = breakdown.length > 0;

  if (isGuest) {
    return (
      <main className="main-content learning-page" id="main">
        {onBack && <BackButton onBack={onBack} />}
        <div className="eyebrow">SIGN IN REQUIRED</div>
        <h1>Your Progress &amp; Quiz Marks</h1>
        <GuestLockCard
          title="Progress Tracking Requires Sign In"
          description="Subject-wise study records, completed subtopics, and saved MCQ quiz mark trends are restricted in Guest Mode. Sign in or create a free Student account to track your progress."
          onSignIn={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
          onBack={onBack}
        />
      </main>
    );
  }

  return (
    <main className="main-content learning-page" id="main">
      {onBack && <BackButton onBack={onBack} />}
      <div className="eyebrow">STUDENT PERFORMANCE TRACKER</div>
      <h1>Your Progress &amp; Quiz Marks</h1>
      <p className="lead">
        Organized cleanly by <strong>Subject</strong> and <strong>Subtopic</strong> for{' '}
        <strong>{auth.user ? auth.user.name : 'Guest Learner'}</strong> — track completed topics and watch your quiz
        scores improve over time.
      </p>

      {/* Top Metrics */}
      {syncError && (
        <div className="notice" role="alert" style={{ borderLeftColor: '#dc2626', marginBottom: '16px' }}>
          <strong>Sync Notice:</strong> {syncError}
        </div>
      )}
      <div className="stat-row">
        <div className="stat">
          <strong>{overallAverage !== null ? `${overallAverage}%` : '—'}</strong>
          <span>
            Quiz Average
            {overallTrend !== null && ` (${overallTrend >= 0 ? '+' : ''}${overallTrend}% trend)`}
          </span>
        </div>
        <div className="stat">
          <strong>{visibleQuizzes.length}</strong>
          <span>Quizzes Saved ({totalCorrect}/{totalAnswered} marks)</span>
        </div>
        <div className="stat">
          <strong>{totalSubtopicsCompleted}</strong>
          <span>Subtopics Completed ({totalSubtopicsStudied} studied)</span>
        </div>
        <div className="stat">
          <strong>{breakdown.length}</strong>
          <span>Active Subjects</span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="progress-controls-bar">
        <nav className="learning-tabs" aria-label="Progress views" style={{ borderBottom: 0, padding: 0 }}>
          <button
            type="button"
            className={activeTab === 'subjects' ? 'selected' : ''}
            aria-pressed={activeTab === 'subjects'}
            onClick={() => setActiveTab('subjects')}
          >
            📚 Subject &amp; Subtopic Breakdown
          </button>
          <button
            type="button"
            className={activeTab === 'quizzes' ? 'selected' : ''}
            aria-pressed={activeTab === 'quizzes'}
            onClick={() => setActiveTab('quizzes')}
          >
            📈 Quiz Marks &amp; Trend ({visibleQuizzes.length})
          </button>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
            <span>Subject:</span>
            <select
              aria-label="Filter by subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              <option value="all">All Subjects ({breakdown.length})</option>
              {breakdown.map((s) => (
                <option key={s.subject} value={s.subject}>
                  {s.subject}
                </option>
              ))}
            </select>
          </label>

          {hasAnyData && (
            <button
              type="button"
              className="learning-control"
              onClick={handleClear}
              style={{ fontSize: '12px', color: confirmClear ? '#b91c1c' : 'var(--muted)' }}
            >
              {confirmClear ? 'Confirm Reset Progress' : 'Reset Progress'}
            </button>
          )}
          {confirmClear && (
            <button
              type="button"
              className="learning-control"
              onClick={() => setConfirmClear(false)}
              style={{ fontSize: '12px' }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {!hasAnyData ? (
        <div className="empty-state" style={{ marginTop: '20px' }}>
          <h2 style={{ marginTop: 0 }}>No progress recorded yet</h2>
          <p>
            Open any subject in Anatomy Syllabus or answer an MCQ quiz to automatically build your subject-wise and
            subtopic-wise performance report.
          </p>
          <div className="practice-actions" style={{ justifyContent: 'center', marginTop: '14px' }}>
            <button type="button" className="primary-action" onClick={() => navigate('/anatomy')}>
              Explore Subjects →
            </button>
            <button type="button" className="secondary-action" onClick={() => navigate('/mcqs')}>
              Take an MCQ Quiz →
            </button>
          </div>
        </div>
      ) : (
        <>
          {activeTab === 'subjects' && (
            <div className="progress-subject-list">
              {visibleSubjects.map((subj, idx) => {
                const open = isExpanded(subj.subject, idx);
                return (
                  <section key={subj.subject} className="progress-subject-card">
                    <button
                      type="button"
                      className="progress-subject-header"
                      aria-expanded={open}
                      onClick={() => toggleSubjectCard(subj.subject, open)}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <h2 style={{ margin: 0, fontSize: '19px', color: 'var(--ink)' }}>{subj.subject}</h2>
                        <span className="muted small">
                          {subj.subtopics.length} {subj.subtopics.length === 1 ? 'subtopic' : 'subtopics'} tracked ·{' '}
                          {subj.subtopicsCompleted} completed
                        </span>
                      </div>

                      <div className="progress-subject-badges">
                        {subj.averageScore !== null && (
                          <span className="progress-badge accent">Avg: {subj.averageScore}%</span>
                        )}
                        {subj.bestScore !== null && (
                          <span className="progress-badge">Best: {subj.bestScore}%</span>
                        )}
                        {subj.improvementDelta !== null && (
                          <span
                            className="progress-delta-pill"
                            data-positive={subj.improvementDelta >= 0}
                          >
                            {subj.improvementDelta >= 0 ? '▲ +' : '▼ '}
                            {subj.improvementDelta}%
                          </span>
                        )}
                        <span className="progress-chevron">{open ? '▲' : '▼'}</span>
                      </div>
                    </button>

                    {open && (
                      <div className="progress-subtopic-table-wrap">
                        <table className="progress-subtopic-table">
                          <thead>
                            <tr>
                              <th scope="col">Subtopic</th>
                              <th scope="col">Study Status</th>
                              <th scope="col">Quizzes</th>
                              <th scope="col">Latest → Best Marks</th>
                              <th scope="col">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {subj.subtopics.map((st) => (
                              <tr key={st.subtopic}>
                                <td>
                                  <strong>{st.subtopic}</strong>
                                </td>
                                <td>
                                  {st.studyStatus === 'completed' ? (
                                    <span className="status-chip completed">✓ Completed ({st.sessionsCompleted})</span>
                                  ) : st.studyStatus === 'studied' ? (
                                    <span className="status-chip studied">📖 In Progress ({st.sessionsStudied})</span>
                                  ) : (
                                    <span className="status-chip quiz-only">Quiz Practiced</span>
                                  )}
                                </td>
                                <td>
                                  {st.quizAttempts.filter((q) => q.answeredQuestions > 0).length}
                                </td>
                                <td>
                                  {st.latestScore !== null ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                      <span>
                                        <strong>{st.latestScore}%</strong> (Best: {st.bestScore}%)
                                      </span>
                                      {st.improvementDelta !== null && (
                                        <span
                                          className="progress-delta-pill"
                                          data-positive={st.improvementDelta >= 0}
                                        >
                                          {st.improvementDelta >= 0 ? '+' : ''}
                                          {st.improvementDelta}%
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="muted">No quiz yet</span>
                                  )}
                                </td>
                                <td>
                                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    {st.unitId && (
                                      <button
                                        type="button"
                                        className="text-button"
                                        onClick={() => navigate(`/study/${encodeURIComponent(st.unitId!)}`)}
                                      >
                                        Study
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="text-button"
                                      onClick={() =>
                                        navigate(
                                          st.unitId
                                            ? `/mcqs/${encodeURIComponent(st.unitId)}`
                                            : '/mcqs'
                                        )
                                      }
                                    >
                                      Practice MCQs
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {activeTab === 'quizzes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <ScoreTrendChart quizzes={visibleQuizzes} />

              <section className="progress-subject-card" style={{ padding: '20px' }}>
                <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>Saved Quiz Attempts</h2>
                {visibleQuizzes.length === 0 ? (
                  <p className="muted">No answered MCQ quizzes recorded for this filter yet.</p>
                ) : (
                  <div className="progress-subtopic-table-wrap">
                    <table className="progress-subtopic-table">
                      <thead>
                        <tr>
                          <th scope="col">Date</th>
                          <th scope="col">Subject / Subtopic</th>
                          <th scope="col">Difficulty</th>
                          <th scope="col">Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...visibleQuizzes].reverse().map((q) => (
                          <tr key={q.id}>
                            <td className="muted small">
                              {new Date(q.updatedAt || q.startedAt).toLocaleString()}
                            </td>
                            <td>
                              <strong>{q.subject}</strong> · {q.subtopic}
                            </td>
                            <td style={{ textTransform: 'capitalize' }}>{q.difficulty}</td>
                            <td>
                              <span
                                className={`status-chip ${
                                  q.percentage >= 70 ? 'completed' : q.percentage >= 50 ? 'studied' : 'low'
                                }`}
                              >
                                {q.correctAnswers}/{q.answeredQuestions} ({q.percentage}%)
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
