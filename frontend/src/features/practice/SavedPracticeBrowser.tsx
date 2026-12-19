import { useEffect, useState } from 'react';
import {
  groupPracticeBySubjectAndTopic,
  type Flashcard,
  type Metadata,
  type Question,
} from './practice';
import { FlashcardView, QuestionView } from './PracticeCards';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type SavedPracticeBrowserProps =
  | {
      kind: 'mcqs';
      items: Question[];
      initialSubject?: string;
      emptyMessage: string;
      onToggleItem: (item: Question) => void;
      retryNonce?: number;
    }
  | {
      kind: 'flashcards';
      items: Flashcard[];
      initialSubject?: string;
      emptyMessage: string;
      onToggleItem: (item: Flashcard) => void;
    };

/**
 * Organizes saved MCQs or Flashcards strictly by Subject -> Topic (module)
 * with subject & topic filter pills and grouped sections.
 */
export function SavedPracticeBrowser(props: SavedPracticeBrowserProps) {
  const { t } = useLanguage();
  const translatedItems = useTranslatedObject(props.items as Metadata[]);
  const groups = groupPracticeBySubjectAndTopic<Metadata>(translatedItems);

  const [selectedSubject, setSelectedSubject] = useState<string>(() => {
    const candidate = props.initialSubject?.trim();
    if (candidate && groups.some(g => g.subject.toLowerCase() === candidate.toLowerCase())) {
      return groups.find(g => g.subject.toLowerCase() === candidate.toLowerCase())!.subject;
    }
    return 'All';
  });
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [topicRetryMap, setTopicRetryMap] = useState<Record<string, number>>({});

  // If the currently filtered subject loses all its items (e.g. unsaved), return cleanly to 'All'.
  useEffect(() => {
    if (selectedSubject !== 'All' && !groups.some(g => g.subject === selectedSubject)) {
      setSelectedSubject('All');
      setSelectedTopic('All');
    }
  }, [groups, selectedSubject]);

  const activeSubjectGroup =
    selectedSubject === 'All' ? null : groups.find(g => g.subject === selectedSubject) ?? null;

  const availableTopics = activeSubjectGroup
    ? activeSubjectGroup.topics
    : groups.flatMap(g =>
        g.topics.map(t => ({
          topic: `${g.subject} · ${t.topic}`,
          rawSubject: g.subject,
          rawTopic: t.topic,
          items: t.items,
        }))
      );

  useEffect(() => {
    if (selectedTopic !== 'All') {
      const stillValid = activeSubjectGroup
        ? activeSubjectGroup.topics.some(t => t.topic === selectedTopic)
        : groups.some(g => g.topics.some(t => `${g.subject}::${t.topic}` === selectedTopic));
      if (!stillValid) setSelectedTopic('All');
    }
  }, [activeSubjectGroup, groups, selectedTopic]);

  if (props.items.length === 0) {
    return <div className="empty-state">{props.emptyMessage}</div>;
  }

  const visibleSubjectGroups = (activeSubjectGroup ? [activeSubjectGroup] : groups)
    .map(g => ({
      ...g,
      topics: g.topics.filter(t => {
        if (selectedTopic === 'All') return true;
        return activeSubjectGroup
          ? t.topic === selectedTopic
          : `${g.subject}::${t.topic}` === selectedTopic;
      }),
    }))
    .filter(g => g.topics.length > 0);

  return (
    <div className="saved-practice-browser">
      {/* Subject Tabs */}
      <div className="saved-filter-section">
        <span className="saved-filter-label">{t('Subject')}</span>
        <div className="saved-filter-pills" role="tablist" aria-label="Filter saved items by subject">
          <button
            type="button"
            role="tab"
            aria-selected={selectedSubject === 'All'}
            className={`saved-filter-pill ${selectedSubject === 'All' ? 'active' : ''}`}
            onClick={() => {
              setSelectedSubject('All');
              setSelectedTopic('All');
            }}
          >
            {t('All Subjects')} ({props.items.length})
          </button>
          {groups.map(group => (
            <button
              key={group.subject}
              type="button"
              role="tab"
              aria-selected={selectedSubject === group.subject}
              className={`saved-filter-pill ${selectedSubject === group.subject ? 'active' : ''}`}
              onClick={() => {
                setSelectedSubject(group.subject);
                setSelectedTopic('All');
              }}
            >
              {group.subject} ({group.total})
            </button>
          ))}
        </div>
      </div>

      {/* Topic Pills */}
      <div className="saved-filter-section">
        <span className="saved-filter-label">{t('Topic')}</span>
        <div className="saved-filter-pills" role="tablist" aria-label="Filter saved items by topic">
          <button
            type="button"
            role="tab"
            aria-selected={selectedTopic === 'All'}
            className={`saved-filter-pill ${selectedTopic === 'All' ? 'active' : ''}`}
            onClick={() => setSelectedTopic('All')}
          >
            {t('All Topics')} ({activeSubjectGroup ? activeSubjectGroup.total : props.items.length})
          </button>
          {activeSubjectGroup
            ? activeSubjectGroup.topics.map(t => (
                <button
                  key={t.topic}
                  type="button"
                  role="tab"
                  aria-selected={selectedTopic === t.topic}
                  className={`saved-filter-pill ${selectedTopic === t.topic ? 'active' : ''}`}
                  onClick={() => setSelectedTopic(t.topic)}
                >
                  {t.topic} ({t.items.length})
                </button>
              ))
            : availableTopics.map(entry => {
                const t = entry as {
                  topic: string;
                  rawSubject: string;
                  rawTopic: string;
                  items: unknown[];
                };
                const compoundKey = `${t.rawSubject}::${t.rawTopic}`;
                return (
                  <button
                    key={compoundKey}
                    type="button"
                    role="tab"
                    aria-selected={selectedTopic === compoundKey}
                    className={`saved-filter-pill ${selectedTopic === compoundKey ? 'active' : ''}`}
                    onClick={() => setSelectedTopic(compoundKey)}
                  >
                    {t.topic} ({t.items.length})
                  </button>
                );
              })}
        </div>
      </div>

      {/* Subject -> Topic Grouped Buckets */}
      <div className="saved-groups-stack">
        {visibleSubjectGroups.map(group => (
          <section key={group.subject} className="saved-subject-section" aria-label={`${group.subject} saved items`}>
            <header className="saved-subject-header">
              <div>
                <span className="eyebrow">{t('SUBJECT')}</span>
                <h3>{group.subject}</h3>
              </div>
              <span className="results-count">
                {group.topics.reduce((sum, t) => sum + t.items.length, 0)}{' '}
                {props.kind === 'mcqs' ? 'MCQs' : 'cards'} · {group.topics.length}{' '}
                {group.topics.length === 1 ? 'topic' : 'topics'}
              </span>
            </header>

            {group.topics.map(topicBucket => {
              const bucketKey = `${group.subject}::${topicBucket.topic}`;
              const localRetry = (props.kind === 'mcqs' ? (props.retryNonce ?? 0) : 0) + (topicRetryMap[bucketKey] ?? 0);
              return (
                <div key={bucketKey} className="saved-topic-bucket">
                  <div className="saved-topic-bar">
                    <div>
                      <strong>{topicBucket.topic}</strong>
                      <span className="practice-meta">
                        {' '}
                        · {topicBucket.items.length}{' '}
                        {props.kind === 'mcqs'
                          ? topicBucket.items.length === 1 ? 'MCQ' : 'MCQs'
                          : topicBucket.items.length === 1 ? 'card' : 'cards'}
                      </span>
                    </div>
                    {props.kind === 'mcqs' && (
                      <button
                        type="button"
                        className="secondary-action saved-topic-reset"
                        onClick={() =>
                          setTopicRetryMap(prev => ({
                            ...prev,
                            [bucketKey]: (prev[bucketKey] ?? 0) + 1,
                          }))
                        }
                      >
                        ↻ Reset {topicBucket.topic}
                      </button>
                    )}
                  </div>

                  {props.kind === 'mcqs' ? (
                    (topicBucket.items as Question[]).map((q, idx) => (
                      <QuestionView
                        key={`${localRetry}:${q.id}`}
                        question={q}
                        index={idx}
                        saved
                        toggleSaved={() => props.onToggleItem(q)}
                        onAnswer={() => {}}
                      />
                    ))
                  ) : (
                    <div className="flashcard-grid">
                      {(topicBucket.items as Flashcard[]).map(card => (
                        <FlashcardView
                          key={card.id}
                          card={card}
                          saved
                          toggle={() => props.onToggleItem(card)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
