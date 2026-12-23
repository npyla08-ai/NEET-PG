import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  apiJson,
  automaticMix,
  isFlashcard,
  isQuestion,
  readMcqWishlist,
  readWishlist,
  saveMcqWishlist,
  saveWishlist,
  type Flashcard,
  type Kind,
  type Mix,
  type Question,
} from '../features/practice/practice';
import { FlashcardView, QuestionView } from '../features/practice/PracticeCards';
import { SavedPracticeBrowser } from '../features/practice/SavedPracticeBrowser';
import { unitsById } from '../lib/catalog';
import { navigate } from '../lib/routes';
import { foundationById } from '../features/content/contentLibrary';
import { getLessonPrototype } from '../features/learning/prototypeLessons';
import { NEET_PG_SUBJECTS, ANATOMY_GROUPS, HIGH_YIELD_SUBJECT_MODULES } from '../features/practice/medicalCurriculum';
import { BackButton } from '../components/BackButton';
import { GuestLockCard } from '../components/GuestLockNotice';
import { getActiveStudentKey, recordQuestionAttempt, upsertQuizAttempt } from '../features/progress/progressStorage';
import { readAuthSession } from '../features/auth/authStorage';
import { fetchUserState, saveUserStateRemote } from '../lib/storage';
import { useLanguage, useTranslatedObject } from '../features/i18n/translationContext';

type BankStats = { total: number; clinical: number; theoretical: number; difficulty?: string };
type PendingGenerationPrompt = {
  message: string;
  availableCount: number;
  neededCount: number;
  items: Array<Question | Flashcard>;
};

function isModuleInCurriculum(subj: string, mod: string): boolean {
  if (!mod.trim()) return true;
  if (subj === 'Anatomy') {
    return ANATOMY_GROUPS.some(group => group.units.some(u => u.title.toLowerCase() === mod.trim().toLowerCase()));
  }
  const list = HIGH_YIELD_SUBJECT_MODULES[subj];
  return list ? list.some(item => item.toLowerCase() === mod.trim().toLowerCase()) : false;
}

export function PracticePage({
  kind,
  unitId,
  initialSubject,
  onBack,
  isGuest = false,
  onOpenLogin,
}: {
  kind: Kind;
  unitId: string | null;
  initialSubject?: string | null;
  onBack?: () => void;
  isGuest?: boolean;
  onOpenLogin?: () => void;
}) {
  const mcqs = kind === 'mcqs';
  const unit = unitId ? unitsById.get(unitId) : undefined;
  const lesson = unitId ? getLessonPrototype(unitId) : undefined;
  const hasLesson = Boolean(lesson || (unitId && foundationById.has(unitId)));
  const startingSubject = initialSubject?.trim() || 'Anatomy';
  const isListedSubject = (NEET_PG_SUBJECTS as readonly string[]).includes(startingSubject);
  const initialModule = lesson?.label ?? unit?.title ?? '';
  const [subject, setSubject] = useState(startingSubject);
  const [module, setModule] = useState(initialModule);
  const [customSubject, setCustomSubject] = useState(!isListedSubject);
  const [customModule, setCustomModule] = useState(() => !isModuleInCurriculum(startingSubject, initialModule));
  const [difficulty, setDifficulty] = useState('moderate');
  const [count, setCount] = useState(10);
  const [mix, setMix] = useState<Mix>(() => automaticMix(10));
  const [questions, setQuestions] = useState<Question[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const activeUserKey = getActiveStudentKey();
  const [wishlist, setWishlist] = useState(() => (isGuest ? [] : readWishlist(activeUserKey)));
  const [mcqWishlist, setMcqWishlist] = useState(() => (isGuest ? [] : readMcqWishlist(activeUserKey)));
  const [wrongQuestionIds, setWrongQuestionIds] = useState<string[]>([]);
  const [savedRetryNonce, setSavedRetryNonce] = useState(0);
  const [view, setView] = useState<'generate' | 'wishlist'>('generate');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [status, setStatus] = useState('Checking Gemini connection…');
  const [score, setScore] = useState({ correct: 0, answered: 0 });
  const [attemptMeta, setAttemptMeta] = useState<{ id: string; startedAt: string } | null>(null);
  const [bankStats, setBankStats] = useState<BankStats | null>(null);
  const [generateNew, setGenerateNew] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<PendingGenerationPrompt | null>(null);
  const [practiceSource, setPracticeSource] = useState<'bank' | 'gemini' | 'hybrid' | null>(null);
  const [generationMeta, setGenerationMeta] = useState<{ generatedCount?: number; bankCount?: number } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const { t } = useLanguage();
  const translatedQuestions = useTranslatedObject(questions);
  const translatedCards = useTranslatedObject(cards);

  useEffect(() => {
    if (isGuest) return;
    const request = new AbortController();
    apiJson('/api/practice/status', { signal: request.signal })
      .then(result => setStatus(result.configured ? 'Gemini is configured. Ready to generate.' : 'Gemini needs a backend API key before new AI generation is available.'))
      .catch(e => { if (!request.signal.aborted) setStatus(e.message); });
    return () => { request.abort(); controller.current?.abort(); };
  }, [isGuest]);

  // Strictly check shared question bank stats whenever (kind, subject, topic, difficulty) changes
  useEffect(() => {
    if (isGuest) return;
    let active = true;
    setPendingPrompt(null);
    apiJson(
      `/api/practice/bank?kind=${kind}&subject=${encodeURIComponent(subject)}&topic=${encodeURIComponent(module)}&difficulty=${encodeURIComponent(difficulty)}`
    )
      .then((stats: BankStats) => {
        if (active) {
          setBankStats(stats);
          setGenerateNew(false);
        }
      })
      .catch(() => { if (active) setBankStats(null); });
    return () => { active = false; };
  }, [kind, subject, module, difficulty, isGuest]);

  function handleCountChange(n: number) {
    const val = Math.max(1, Math.min(30, n));
    setCount(val);
    setMix(automaticMix(val));
    setPendingPrompt(null);
  }

  function handleSubjectSelect(newSubj: string) {
    if (newSubj === '__custom__') {
      setCustomSubject(true);
      setSubject('');
      setModule('');
      setCustomModule(true);
    } else {
      setCustomSubject(false);
      setSubject(newSubj);
      setModule('');
      setCustomModule(false);
    }
  }

  function handleModuleSelect(newMod: string) {
    if (newMod === '__custom__') {
      setCustomModule(true);
      setModule('');
    } else {
      setCustomModule(false);
      setModule(newMod);
    }
  }

  function applyLoadedPracticeSet(
    items: Array<Question | Flashcard>,
    sourceName: 'bank' | 'gemini' | 'hybrid',
    stats?: BankStats,
    meta?: { generatedCount?: number; bankCount?: number }
  ) {
    if (stats) setBankStats(stats);
    setPracticeSource(sourceName);
    setGenerationMeta(meta ?? null);
    setPendingPrompt(null);
    if (mcqs) {
      setQuestions(items as Question[]);
      setWrongQuestionIds([]);
      setScore({ correct: 0, answered: 0 });
      setAttemptMeta({
        id: `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        startedAt: new Date().toISOString(),
      });
    } else {
      setCards(items as Flashcard[]);
    }
  }

  async function generate(event?: FormEvent, forceNew?: boolean) {
    if (event) event.preventDefault();
    setError('');
    if (!subject.trim()) { setError('Enter a subject.'); return; }
    if (!Number.isInteger(count) || count < 1 || count > 30) { setError('Choose 1–30 items.'); return; }
    if (mcqs && (Object.values(mix).some(n => !Number.isInteger(n) || n < 0) || Object.values(mix).reduce((a, b) => a + b, 0) !== count)) {
      setError('The question type counts must add up to the total.');
      return;
    }

    const explicitlyGenerating = forceNew !== undefined ? forceNew : generateNew;
    setBusy(true);
    const request = new AbortController();
    controller.current = request;
    const timeout = window.setTimeout(() => request.abort(), 100000);
    const token = readAuthSession().token;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const requestPayload = {
      kind,
      subject,
      topic: module,
      module,
      difficulty,
      count,
      ...(mcqs ? { mix } : {}),
    };

    try {
      if (!explicitlyGenerating) {
        const fetched = await apiJson('/api/practice/fetch', {
          method: 'POST',
          signal: request.signal,
          headers,
          body: JSON.stringify(requestPayload),
        });
        if (fetched.bankStats) setBankStats(fetched.bankStats);
        if (fetched.sufficient && Array.isArray(fetched.items) && fetched.items.length >= count) {
          applyLoadedPracticeSet(fetched.items, 'bank', fetched.bankStats);
          return;
        }
        if (fetched.promptRequired) {
          setPendingPrompt({
            message:
              fetched.message ||
              `No ${difficulty} ${mcqs ? 'questions' : 'flashcards'} found for ${module || subject}. Generate a new set?`,
            availableCount: Number(fetched.availableCount ?? 0),
            neededCount: Number(fetched.neededCount ?? count),
            items: Array.isArray(fetched.items) ? fetched.items : [],
          });
          return;
        }
      }

      const result = await apiJson('/api/practice/generate', {
        method: 'POST',
        signal: request.signal,
        headers,
        body: JSON.stringify({
          ...requestPayload,
          generateNew: explicitlyGenerating,
        }),
      });
      if (!Array.isArray(result.items) || result.items.length === 0 || !result.items.every(mcqs ? isQuestion : isFlashcard)) {
        throw new Error('The generated set was invalid. Please try again.');
      }
      setGenerateNew(false);
      applyLoadedPracticeSet(
        result.items,
        result.source ?? (explicitlyGenerating ? 'gemini' : 'bank'),
        result.bankStats,
        { generatedCount: result.generatedCount, bankCount: result.bankCount }
      );
    } catch (e) {
      setError(e instanceof Error && e.name === 'AbortError' ? 'Generation stopped or timed out. Try fewer items.' : e instanceof Error ? e.message : 'Generation failed.');
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (isGuest) {
      setWishlist([]);
      setMcqWishlist([]);
      return;
    }
    let active = true;
    const localList = readWishlist(activeUserKey);
    const localMcqList = readMcqWishlist(activeUserKey);
    setWishlist(localList);
    setMcqWishlist(localMcqList);
    fetchUserState().then(remote => {
      if (!active || !remote) return;
      const seenCards = new Set<string>();
      const mergedCards = [...localList, ...(remote.wishlist || [])].filter(
        c => isFlashcard(c) && !seenCards.has(c.id) && Boolean(seenCards.add(c.id))
      );
      const seenMcqs = new Set<string>();
      const mergedMcqs = [...localMcqList, ...(remote.mcqWishlist || [])].filter(
        q => isQuestion(q) && !seenMcqs.has(q.id) && Boolean(seenMcqs.add(q.id))
      );
      const patch: { wishlist?: Flashcard[]; mcqWishlist?: Question[] } = {};
      if (mergedCards.length > 0) {
        saveWishlist(mergedCards, activeUserKey);
        setWishlist(mergedCards);
        if (mergedCards.length > (remote.wishlist?.length ?? 0)) patch.wishlist = mergedCards;
      }
      if (mergedMcqs.length > 0) {
        saveMcqWishlist(mergedMcqs, activeUserKey);
        setMcqWishlist(mergedMcqs);
        if (mergedMcqs.length > (remote.mcqWishlist?.length ?? 0)) patch.mcqWishlist = mergedMcqs;
      }
      if (patch.wishlist || patch.mcqWishlist) {
        void saveUserStateRemote(patch);
      }
    });
    return () => { active = false; };
  }, [isGuest, activeUserKey]);

  function toggleWishlist(card: Flashcard) {
    if (isGuest) return;
    const canonical = cards.find(c => c.id === card.id) ?? wishlist.find(c => c.id === card.id) ?? card;
    const previous = readWishlist(activeUserKey);
    const removing = previous.some(saved => saved.id === canonical.id);
    const next = removing ? previous.filter(saved => saved.id !== canonical.id) : [canonical, ...previous];
    if (saveWishlist(next, activeUserKey)) {
      setWishlist(next);
      setSaveMessage(removing ? 'Removed from wishlist.' : 'Saved to your personal wishlist.');
      void saveUserStateRemote({ wishlist: next });
    }
    else setSaveMessage('Could not save: browser storage is unavailable or full. Your wishlist was not changed.');
  }

  function toggleMcqWishlist(question: Question) {
    if (isGuest) return;
    const canonical = questions.find(item => item.id === question.id) ?? mcqWishlist.find(item => item.id === question.id) ?? question;
    const previous = readMcqWishlist(activeUserKey);
    const removing = previous.some(saved => saved.id === canonical.id);
    const next = removing ? previous.filter(saved => saved.id !== canonical.id) : [canonical, ...previous];
    if (saveMcqWishlist(next, activeUserKey)) {
      setMcqWishlist(next);
      setSaveMessage(removing ? 'Removed from Saved MCQs.' : 'Saved MCQ for future practice.');
      void saveUserStateRemote({ mcqWishlist: next });
    } else {
      setSaveMessage('Could not save: browser storage is unavailable or full. Your Saved MCQs were not changed.');
    }
  }

  function saveWrongMcqs() {
    if (isGuest) return;
    const wrongSet = new Set(wrongQuestionIds);
    const wrongItems = questions.filter(q => wrongSet.has(q.id));
    if (wrongItems.length === 0) return;
    const previous = readMcqWishlist(activeUserKey);
    const existingIds = new Set(previous.map(item => item.id));
    const additions = wrongItems.filter(item => !existingIds.has(item.id));
    if (additions.length === 0) {
      setSaveMessage('All wrong answers from this session are already in Saved MCQs.');
      return;
    }
    const next = [...additions, ...previous];
    if (saveMcqWishlist(next, activeUserKey)) {
      setMcqWishlist(next);
      setSaveMessage(`Saved ${additions.length} wrong ${additions.length === 1 ? 'question' : 'questions'} for future practice.`);
      void saveUserStateRemote({ mcqWishlist: next });
    } else {
      setSaveMessage('Could not save: browser storage is unavailable or full.');
    }
  }

  const total = Object.values(mix).reduce((a, b) => a + b, 0);

  if (isGuest) {
    return (
      <main className="main-content practice-page" id="main">
        {onBack && <BackButton onBack={onBack} />}
        <div className="eyebrow">SIGN IN REQUIRED</div>
        <h1>{mcqs ? 'MCQs' : 'Flashcards'}</h1>
        <GuestLockCard
          title={mcqs ? 'MCQ Practice Requires Sign In' : 'Flashcards Require Sign In'}
          description={
            mcqs
              ? 'Topic MCQ question banks, clinical vignettes, and score tracking are restricted in Guest Mode. Sign in or create a free Student account to practice MCQs.'
              : 'Interactive active-recall flip flashcards and wishlists are restricted in Guest Mode. Sign in or create a free Student account to unlock flashcards.'
          }
          onSignIn={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
          onBack={onBack}
        />
      </main>
    );
  }

  return <main className="main-content practice-page" id="main">
    <div className="page-back-bar no-print" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
      {onBack && <BackButton onBack={onBack} />}
      {unit && <button className="text-button" onClick={() => navigate(`/${hasLesson ? 'study' : 'anatomy'}/${encodeURIComponent(unit.id)}`)}>{hasLesson ? t('Back to lesson') : t('Back to topic')}</button>}
    </div>
    <div className="eyebrow">{t('PERSONAL PRACTICE · TOPIC QUESTION BANK & AI')}</div>
    <h1>{mcqs ? t('MCQs') : t('Flashcards')}</h1>
    <p className="lead">{mcqs ? t('Build a focused question set, then save tricky or missed MCQs to practice again later.') : t('Turn a topic into active recall, then keep useful cards in your wishlist.')}</p>
    <div className="notice">{t('AI-generated practice may contain errors and has not been medically reviewed. Check explanations against trusted textbooks. Questions are saved to the topic bank and served jumbled to minimize repetitive generation costs.')}</div>
    <nav className="practice-actions" aria-label={mcqs ? 'MCQ views' : 'Flashcard views'}>
      <button aria-pressed={view === 'generate'} onClick={() => setView('generate')}>
        {mcqs ? t('Practice MCQs') : t('Practice flashcards')}
      </button>
      <button
        aria-pressed={view === 'wishlist'}
        onClick={() => {
          if (mcqs) setMcqWishlist(readMcqWishlist(activeUserKey));
          else setWishlist(readWishlist(activeUserKey));
          setView('wishlist');
        }}
      >
        {mcqs ? `${t('Saved MCQs')} (${mcqWishlist.length})` : `${t('My wishlist')} (${wishlist.length})`}
      </button>
    </nav>
    {view === 'generate' && <>
      <p className="practice-meta" role="status">{t(status)}</p>

      {bankStats && bankStats.total > 0 ? (
        <div className="notice" style={{ background: 'var(--surface-soft)', borderLeft: '3px solid var(--accent)', margin: '14px 0', padding: '12px 16px' }}>
          <strong>📚 {t('Shared Question Bank')} ({t(difficulty)}):</strong> {bankStats.total} {t(mcqs ? 'questions' : 'cards')} {t('available for')} {t(module ? `"${module}"` : subject)}
          {mcqs && bankStats.clinical > 0 && bankStats.theoretical > 0 ? ` (${bankStats.clinical} ${t('clinical')}, ${bankStats.theoretical} ${t('theoretical')})` : ''}.
          <div style={{ marginTop: '4px', fontSize: '13px', color: 'var(--muted)' }}>
            {t('Matching shared questions load straight from the database at zero AI cost. Difficulty levels are never mixed.')}
          </div>
        </div>
      ) : (
        <div className="notice" style={{ background: 'var(--surface-soft)', borderLeft: '3px solid var(--muted)', margin: '14px 0', padding: '12px 16px' }}>
          <strong>📚 {t('Shared Question Bank')} ({t(difficulty)}):</strong> {t('No')} {t(difficulty)} {t(mcqs ? 'questions' : 'cards')} {t('saved yet for')} {t(module ? `"${module}"` : subject)}. {t('You will be asked before calling Gemini AI to generate and share a new set.')}
        </div>
      )}

      <form className="practice-form" onSubmit={e => generate(e)}>
        <fieldset disabled={busy}><legend>{mcqs ? t('Customize your questions') : t('Customize your flashcards')}</legend>
          <div className="practice-fields">
            <label>
              {t('Subject')}
              {!customSubject ? (
                <select
                  value={subject}
                  onChange={e => handleSubjectSelect(e.target.value)}
                >
                  {NEET_PG_SUBJECTS.map(subj => (
                    <option key={subj} value={subj}>
                      {t(subj)}
                    </option>
                  ))}
                  <option value="__custom__">✏️ {t('Other / Custom Subject…')}</option>
                </select>
              ) : (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    required
                    maxLength={100}
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder={t('Type subject name…')}
                    style={{ flex: 1 }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="learning-control"
                    style={{ fontSize: '12px', padding: '6px 10px', whiteSpace: 'nowrap' }}
                    onClick={() => handleSubjectSelect('Anatomy')}
                  >
                    {t('Select from list')}
                  </button>
                </div>
              )}
            </label>

            <label>
              {t('Module or subtopic (optional)')}
              {!customModule ? (
                <select
                  value={module}
                  onChange={e => handleModuleSelect(e.target.value)}
                >
                  <option value="">-- {t('All / General')} {t(subject)} --</option>
                  {subject === 'Anatomy' ? (
                    ANATOMY_GROUPS.map(group => (
                      <optgroup key={group.sectionId} label={t(group.sectionTitle)}>
                        {group.units.map(u => (
                          <option key={u.id} value={u.title}>
                            {t(u.title)}
                          </option>
                        ))}
                      </optgroup>
                    ))
                  ) : HIGH_YIELD_SUBJECT_MODULES[subject] ? (
                    <optgroup label={`${t(subject)} ${t('High-Yield Modules')}`}>
                      {HIGH_YIELD_SUBJECT_MODULES[subject].map(item => (
                        <option key={item} value={item}>
                          {t(item)}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  <option value="__custom__">✏️ {t('Type custom subtopic…')}</option>
                </select>
              ) : (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    maxLength={150}
                    value={module}
                    onChange={e => setModule(e.target.value)}
                    placeholder={subject === 'Anatomy' ? t('e.g. Axilla or Brachial plexus…') : t('e.g. Specific condition, drug, or organ…')}
                    style={{ flex: 1 }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="learning-control"
                    style={{ fontSize: '12px', padding: '6px 10px', whiteSpace: 'nowrap' }}
                    onClick={() => {
                      setCustomModule(false);
                      setModule('');
                    }}
                  >
                    {t('Select from list')}
                  </button>
                </div>
              )}
            </label>
            <label>
              {t('Difficulty')}
              <select value={difficulty} onChange={e => setDifficulty(e.target.value)}>
                <option value="light">{t('Light')}</option>
                <option value="moderate">{t('Moderate')}</option>
                <option value="high">{t('High')}</option>
              </select>
            </label>
            <label>
              {mcqs ? t('Number of questions') : t('Number of flashcards')}
              <input
                type="number"
                min={1}
                max={30}
                required
                value={count}
                onChange={e => handleCountChange(Number(e.target.value))}
              />
              <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                {[5, 10, 15, 20, 25, 30].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    className={`learning-control ${count === preset ? 'selected' : ''}`}
                    style={{
                      padding: '4px 10px',
                      fontSize: '12px',
                      fontWeight: count === preset ? 700 : 500,
                      background: count === preset ? 'var(--accent)' : 'var(--surface-soft)',
                      color: count === preset ? 'white' : 'var(--ink)',
                      borderColor: count === preset ? 'var(--accent)' : 'var(--border)',
                      borderRadius: '6px',
                      cursor: 'pointer'
                    }}
                    onClick={() => handleCountChange(preset)}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </label>
          </div>
          {mcqs && <div className="question-mix"><h2>{t('Question mix')}</h2><p>{t('Questions are divided evenly between clinical and theoretical, with any extra question assigned to clinical. You can adjust each count.')}</p>
            <div className="practice-fields">{(['clinical', 'theoretical'] as const).map(type => <label key={type}>{type === 'clinical' ? t('Clinical') : t('Theoretical')}<input type="number" min={0} max={count} required value={mix[type]} onChange={e => setMix({ ...mix, [type]: Number(e.target.value) })} /></label>)}</div>
            <p role="status">{t('Allocated')}: {total} / {count}{total !== count && ` — ${t('adjust the counts to match.')}`}</p>
            <button type="button" onClick={() => setMix(automaticMix(count))}>{t('Auto-divide questions')}</button>
            <p>{t('Image-based questions will be available when built-in medical images are ready.')}</p>
          </div>}

          {bankStats && bankStats.total > 0 && (
            <div style={{ margin: '16px 0 10px', padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={generateNew}
                  onChange={e => setGenerateNew(e.target.checked)}
                />
                <span>✨ {t('Generate brand new questions with Gemini AI (appends to topic bank)')}</span>
              </label>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '6px', paddingLeft: '24px', lineHeight: 1.5 }}>
                {bankStats.total < count ? (
                  <span style={{ color: '#0284c7', fontWeight: 600 }}>
                    ⚡ <strong>{t('Auto-fill active:')}</strong> {t('Your bank currently has')} {bankStats.total} {t(mcqs ? 'questions' : 'cards')}. {t('Gemini will generate the missing')} {count - bankStats.total} {t(mcqs ? 'questions' : 'cards')} {t('to complete your set of')} {count} {t('and append them to your bank.')}
                  </span>
                ) : generateNew ? (
                  <span>
                    {t('Gemini will generate')} {count} {t('fresh questions and add them to your bank')} ({bankStats.total} → {bankStats.total + count}).
                  </span>
                ) : (
                  <span>
                    {t('All')} {count} {t('questions will be drawn jumbled from the')} {bankStats.total} {t('saved items (zero API cost, instant load).')}
                  </span>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
            <button className="primary-action" type="submit" disabled={mcqs && total !== count}>
              {busy
                ? t('Checking / Preparing…')
                : generateNew
                ? (mcqs ? `✨ ${t('Generate')} ${count} ${t('New')} ${t(difficulty)} ${t('MCQs')}` : `✨ ${t('Generate')} ${count} ${t('New')} ${t(difficulty)} ${t('Cards')}`)
                : bankStats && bankStats.total >= count
                ? (mcqs ? `${t('Practice')} ${count} ${t('Shared')} ${t(difficulty)} ${t('MCQs')}` : `${t('Practice')} ${count} ${t('Shared')} ${t(difficulty)} ${t('Cards')}`)
                : (mcqs ? `${t('Load')} ${count} ${t(difficulty)} ${t('MCQs')}` : `${t('Load')} ${count} ${t(difficulty)} ${t('Cards')}`)}
            </button>
          </div>
        </fieldset>
      </form>
      {pendingPrompt && !busy && (
        <div className="practice-card" role="region" aria-label="Confirm AI question generation" style={{ borderColor: 'var(--accent)', background: 'var(--surface-soft)' }}>
          <h3 style={{ marginTop: 0 }}>{t(pendingPrompt.message)}</h3>
          <p className="practice-meta" style={{ margin: '6px 0 12px' }}>
            {t('Subject')}: <strong>{t(subject)}</strong> · {t('Topic')}: <strong>{t(module || `General ${subject}`)}</strong> · {t('Difficulty')}: <strong>{t(difficulty)}</strong>
            {' '}— {t('Newly generated items will be saved to the shared question bank for all students.')}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="primary-action"
              onClick={() => void generate(undefined, true)}
            >
              ✨ {t('Generate a New Set')} ({t(difficulty)})
            </button>
            {pendingPrompt.availableCount > 0 && pendingPrompt.items.length > 0 && (
              <button
                type="button"
                className="secondary-action"
                onClick={() => applyLoadedPracticeSet(pendingPrompt.items, 'bank', bankStats ?? undefined)}
              >
                {t('Practice')} {pendingPrompt.availableCount} {t('Existing')} {t(difficulty)} {mcqs ? t('MCQs') : t('Cards')}
              </button>
            )}
            <button type="button" className="secondary-action" onClick={() => setPendingPrompt(null)}>
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}
      {busy && <p role="status">{t('Checking the shared bank / preparing your practice set…')}</p>}
      {error && <p className="notice" role="alert">{t(error)}</p>}
    </>}
    <p role="status" className="practice-meta">
      {saveMessage ? t(saveMessage) : (mcqs
        ? t('Tap the heart on any MCQ (or save wrong answers) to practice it later in Saved MCQs or Saved.')
        : t('Wishlist cards are saved to your account when connected, with browser-local fallback offline.'))}
    </p>
    {mcqs && view === 'generate' && translatedQuestions.length > 0 && <section aria-label="Generated questions">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
        <div>
          <h2>{t('Your practice set')}</h2>
          <p className="practice-meta" style={{ margin: 0 }}>
            {translatedQuestions[0].subject}{translatedQuestions[0].module && ` / ${translatedQuestions[0].module}`} · {translatedQuestions.length} {t('questions')}
            {practiceSource === 'bank'
              ? ` · 📦 ${t('Served jumbled from topic bank')} (${bankStats?.total ?? translatedQuestions.length} ${t('total saved')})`
              : practiceSource === 'hybrid'
              ? ` · ⚡ ${t('Combined')}: ${generationMeta?.bankCount ?? (translatedQuestions.length - (generationMeta?.generatedCount ?? 0))} ${t('from topic bank')} + ${generationMeta?.generatedCount ?? 0} ${t('generated fresh with AI')}`
              : ` · ✨ ${t('Generated fresh with AI')}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {wrongQuestionIds.length > 0 && (
            <button className="secondary-action" type="button" onClick={saveWrongMcqs} title="Save every missed question from this set into Saved MCQs">
              ♥ {t('Save Wrong Answers')} ({wrongQuestionIds.length})
            </button>
          )}
          <button className="secondary-action" type="button" onClick={() => generate(undefined, false)} title="Re-shuffle and practice again from topic bank">
            🔀 {t('Jumble & Practice Again')}
          </button>
          <button className="secondary-action" type="button" onClick={() => generate(undefined, true)} title="Generate fresh questions with AI and append to topic bank">
            ✨ {t('Generate More with AI')}
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <p role="status" style={{ margin: 0 }}>
          {score.correct} {t('correct')} / {score.answered} {t('answered')} · {translatedQuestions.length - score.answered} {t('remaining')}
          {score.answered > 0 && ` (${Math.round((score.correct / score.answered) * 100)}%)`}
        </p>
        {score.answered > 0 && (
          <span style={{ fontSize: '12px', color: '#047857', fontWeight: 600 }}>
            ✓ {t('Saved to Progress')} ·{' '}
            <button type="button" className="text-button" onClick={() => navigate('/progress')} style={{ padding: 0, textDecoration: 'underline' }}>
              {t('View Progress')} →
            </button>
          </span>
        )}
      </div>
      {translatedQuestions.map((q, index) => (
        <QuestionView
          key={q.id}
          question={q}
          index={index}
          saved={mcqWishlist.some(item => item.id === q.id)}
          toggleSaved={() => toggleMcqWishlist(q)}
          onAnswer={(correct, selectedIndex) => {
            const origQ = questions[index] ?? q;
            if (!correct) {
              setWrongQuestionIds(prev => (prev.includes(origQ.id) ? prev : [...prev, origQ.id]));
            }
            recordQuestionAttempt({
              questionId: origQ.id,
              quizAttemptId: attemptMeta?.id,
              subject: origQ.subject || subject,
              topic: origQ.module || module || 'General',
              difficulty: origQ.difficulty || difficulty,
              selectedIndex,
              correct,
            });
            setScore(prev => {
              const nextCorrect = prev.correct + Number(correct);
              const nextAnswered = prev.answered + 1;
              if (attemptMeta) {
                upsertQuizAttempt({
                  id: attemptMeta.id,
                  subject: questions[0]?.subject || subject,
                  subtopic: questions[0]?.module || module || 'General',
                  unitId: unit?.id || '',
                  difficulty,
                  totalQuestions: questions.length,
                  answeredQuestions: nextAnswered,
                  correctAnswers: nextCorrect,
                  source: practiceSource ?? 'bank',
                  startedAt: attemptMeta.startedAt,
                });
              }
              return { correct: nextCorrect, answered: nextAnswered };
            });
          }}
        />
      ))}
    </section>}
    {mcqs && view === 'wishlist' && <section aria-label="Saved MCQs">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
        <div>
          <h2>{t('Saved MCQs')} ({mcqWishlist.length})</h2>
          <p className="practice-meta" style={{ margin: 0 }}>
            {t('Organized separately by subject and topic so you can revise missed questions cleanly.')}
          </p>
        </div>
        {mcqWishlist.length > 0 && (
          <button
            className="secondary-action"
            type="button"
            onClick={() => setSavedRetryNonce(n => n + 1)}
          >
            ↻ {t('Reset All & Practice Again')}
          </button>
        )}
      </div>
      <SavedPracticeBrowser
        kind="mcqs"
        items={mcqWishlist}
        initialSubject={subject}
        emptyMessage={t('No saved MCQs yet. Practice a set and tap the heart on any question (or click "Save Wrong Answers") to save it here.')}
        onToggleItem={toggleMcqWishlist}
        retryNonce={savedRetryNonce}
      />
    </section>}
    {!mcqs && <section aria-label={view === 'wishlist' ? 'Saved flashcards' : 'Generated flashcards'}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
        <div>
          <h2>{view === 'wishlist' ? `${t('My wishlist')} (${wishlist.length})` : t('Your flashcards')}</h2>
          {view === 'wishlist' && (
            <p className="practice-meta" style={{ margin: 0 }}>
              {t('Organized separately by subject and topic for focused active-recall revision.')}
            </p>
          )}
          {view === 'generate' && translatedCards.length > 0 && (
            <p className="practice-meta" style={{ margin: 0 }}>
              {translatedCards[0].subject}{translatedCards[0].module && ` / ${translatedCards[0].module}`} · {translatedCards.length} {t('cards')}
            </p>
          )}
        </div>
        {view === 'generate' && translatedCards.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="secondary-action" type="button" onClick={() => generate(undefined, false)} title="Re-shuffle and practice again from topic bank">
              🔀 {t('Jumble & Practice Again')}
            </button>
            <button className="secondary-action" type="button" onClick={() => generate(undefined, true)} title="Generate fresh cards with AI and append to topic bank">
              ✨ {t('Generate More with AI')}
            </button>
          </div>
        )}
      </div>
      {view === 'wishlist' ? (
        <SavedPracticeBrowser
          kind="flashcards"
          items={wishlist}
          initialSubject={subject}
          emptyMessage={t('No saved cards yet. Generate a set and tap the heart on a card.')}
          onToggleItem={toggleWishlist}
        />
      ) : translatedCards.length === 0 ? (
        <div className="empty-state">{t('Choose your topic above to generate your first set.')}</div>
      ) : (
        <div className="flashcard-grid">
          {translatedCards.map(card => (
            <FlashcardView
              key={card.id}
              card={card}
              saved={wishlist.some(saved => saved.id === card.id)}
              toggle={() => toggleWishlist(card)}
            />
          ))}
        </div>
      )}
    </section>}
  </main>;
}
