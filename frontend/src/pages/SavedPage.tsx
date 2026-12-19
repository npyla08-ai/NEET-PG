import { useEffect, useState } from 'react';
import { unitsById } from '../lib/catalog';
import type { PublicCatalog } from '../services/catalogApi';
import { UnitList } from '../components/UnitList';
import { BackButton } from '../components/BackButton';
import { GuestLockCard } from '../components/GuestLockNotice';
import { navigate } from '../lib/routes';
import { getActiveStudentKey } from '../features/progress/progressStorage';
import {
  isFlashcard,
  isQuestion,
  readMcqWishlist,
  readWishlist,
  saveMcqWishlist,
  saveWishlist,
  type Flashcard,
  type Question,
} from '../features/practice/practice';
import { SavedPracticeBrowser } from '../features/practice/SavedPracticeBrowser';
import { fetchUserState, saveUserStateRemote } from '../lib/storage';
import { useLanguage } from '../features/i18n/translationContext';

type Props = {
  bookmarks: string[];
  toggle: (id: string) => void;
  open: (id: string) => void;
  onBack?: () => void;
  catalog?: PublicCatalog;
  isGuest?: boolean;
  onOpenLogin?: () => void;
};

export function SavedPage({ bookmarks, toggle, open, onBack, catalog, isGuest = false, onOpenLogin }: Props) {
  const { t } = useLanguage();
  const activeUserKey = getActiveStudentKey();
  const [savedMcqs, setSavedMcqs] = useState<Question[]>(() => (isGuest ? [] : readMcqWishlist(activeUserKey)));
  const [savedCards, setSavedCards] = useState<Flashcard[]>(() => (isGuest ? [] : readWishlist(activeUserKey)));
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (isGuest) {
      setSavedMcqs([]);
      setSavedCards([]);
      return;
    }
    let active = true;
    const localMcqs = readMcqWishlist(activeUserKey);
    const localCards = readWishlist(activeUserKey);
    setSavedMcqs(localMcqs);
    setSavedCards(localCards);

    fetchUserState().then(remote => {
      if (!active || !remote) return;
      const seenMcqs = new Set<string>();
      const mergedMcqs = [...localMcqs, ...(remote.mcqWishlist || [])].filter(
        q => isQuestion(q) && !seenMcqs.has(q.id) && Boolean(seenMcqs.add(q.id))
      );
      const seenCards = new Set<string>();
      const mergedCards = [...localCards, ...(remote.wishlist || [])].filter(
        c => isFlashcard(c) && !seenCards.has(c.id) && Boolean(seenCards.add(c.id))
      );
      saveMcqWishlist(mergedMcqs, activeUserKey);
      saveWishlist(mergedCards, activeUserKey);
      setSavedMcqs(mergedMcqs);
      setSavedCards(mergedCards);
    });
    return () => { active = false; };
  }, [isGuest, activeUserKey]);

  function toggleSavedMcq(question: Question) {
    const next = savedMcqs.filter(item => item.id !== question.id);
    if (saveMcqWishlist(next, activeUserKey)) {
      setSavedMcqs(next);
      void saveUserStateRemote({ mcqWishlist: next });
    }
  }

  function toggleSavedCard(card: Flashcard) {
    const next = savedCards.filter(item => item.id !== card.id);
    if (saveWishlist(next, activeUserKey)) {
      setSavedCards(next);
      void saveUserStateRemote({ wishlist: next });
    }
  }

  if (isGuest) {
    return (
      <main id="main" className="main-content">
        {onBack && <BackButton onBack={onBack} />}
        <div className="eyebrow">SIGN IN REQUIRED</div>
        <h1>Saved workspace</h1>
        <GuestLockCard
          title="Saved Items Require Sign In"
          description="Guest Mode allows reading lesson previews only. Please sign in or create a free Student or Faculty account to save lessons, MCQs, and flashcards."
          onSignIn={() => (onOpenLogin ? onOpenLogin() : navigate('/login'))}
          onBack={onBack}
        />
      </main>
    );
  }
  const units = bookmarks
    .map(id => catalog?.units.find(u => u.id === id) ?? unitsById.get(id))
    .filter((unit): unit is NonNullable<typeof unit> => Boolean(unit));

  return (
    <main id="main" className="main-content practice-page">
      {onBack && <BackButton onBack={onBack} />}
      <div className="eyebrow">{t('YOUR LOCAL WORKSPACE')}</div>
      <h1>{t('Saved items')}</h1>
      <p className="lead">{t('Bookmarked syllabus topics, saved MCQs, and wishlist flashcards saved for future review.')}</p>

      <section aria-label="Saved topics">
        <div className="section-title">
          <h2>{t('Saved topics')} ({units.length})</h2>
        </div>
        <UnitList units={units} bookmarks={bookmarks} open={open} toggle={toggle} empty={t('No bookmarks yet. Open Anatomy and select ☆ to save a unit.')} />
      </section>

      <section aria-label="Saved MCQs" style={{ marginTop: '28px' }}>
        <div className="section-title" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <h2>{t('Saved MCQs')} ({savedMcqs.length})</h2>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {savedMcqs.length > 0 && (
              <button type="button" className="secondary-action" onClick={() => setRetryNonce(n => n + 1)}>
                ↻ {t('Reset Answers')}
              </button>
            )}
            <button type="button" className="secondary-action" onClick={() => navigate('/mcqs')}>
              {t('Practice MCQs')} →
            </button>
          </div>
        </div>
        <SavedPracticeBrowser
          kind="mcqs"
          items={savedMcqs}
          emptyMessage={t('No saved MCQs yet. Tap the heart on any MCQ (or click "Save Wrong Answers") during practice to revisit it here.')}
          onToggleItem={toggleSavedMcq}
          retryNonce={retryNonce}
        />
      </section>

      <section aria-label="Saved flashcards" style={{ marginTop: '28px' }}>
        <div className="section-title" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <h2>{t('Saved flashcards')} ({savedCards.length})</h2>
          <button type="button" className="secondary-action" onClick={() => navigate('/flashcards')}>
            {t('Open Flashcards')} →
          </button>
        </div>
        <SavedPracticeBrowser
          kind="flashcards"
          items={savedCards}
          emptyMessage={t('No saved flashcards yet. Generate flashcards and tap the heart on any card to save it here.')}
          onToggleItem={toggleSavedCard}
        />
      </section>
    </main>
  );
}
