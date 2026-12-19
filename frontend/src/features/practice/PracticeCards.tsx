import { useRef, useState } from 'react';
import type { Flashcard, Question } from './practice';
import { useLanguage } from '../i18n/translationContext';
export function SaveHeartButton({
  saved,
  label,
  onToggle,
}: {
  saved: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      className="flashcard-heart"
      type="button"
      aria-pressed={saved}
      aria-label={`${saved ? 'Remove from' : 'Add to'} ${label}`}
      title={saved ? `Remove from ${label}` : `Save to ${label}`}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" focusable="false">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>
    </button>
  );
}

export function FlashcardView({ card, saved, toggle }: { card: Flashcard; saved: boolean; toggle: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const { t } = useLanguage();
  return <article className="practice-card flip-card">
    <header className="flashcard-header">
      <p className="practice-meta">{t(card.subject)}{card.module && ` / ${t(card.module)}`} · {t(card.difficulty)}</p>
      <SaveHeartButton saved={saved} label={`wishlist: ${card.front}`} onToggle={toggle} />
    </header>
    <button type="button" className={`flashcard-flip ${flipped ? 'is-flipped' : ''}`}
      aria-pressed={flipped} onClick={() => setFlipped(value => !value)}>
      <span className="flashcard-rotor">
        <span className="flashcard-face flashcard-front" aria-hidden={flipped}>
          <span className="flashcard-side-label">{t('QUESTION')}</span>
          <span className="flashcard-text">{card.front}</span>
          <span className="flashcard-hint">{t('Tap or click to reveal answer')}</span>
        </span>
        <span className="flashcard-face flashcard-back" aria-hidden={!flipped}>
          <span className="flashcard-side-label">{t('ANSWER')}</span>
          <span className="flashcard-text">{card.back}</span>
          <span className="flashcard-hint">{t('Tap or click to return to question')}</span>
        </span>
      </span>
    </button>
    <footer className="flashcard-provenance">{t('AI-generated · Not medically reviewed')} · {new Date(card.generatedAt).toLocaleDateString()}</footer>
  </article>;
}

export function QuestionOptions({ question: q, choice, select }: { question: Question; choice: number | null; select: (index: number) => void }) {
  const { t } = useLanguage();
  return <fieldset><legend>{q.question}</legend>
    {q.options.map((option, index) => {
      const correct = choice !== null && index === q.answerIndex;
      const incorrect = choice === index && index !== q.answerIndex;
      return <button type="button" className={`answer-option mcq-option ${correct ? 'answer-correct' : incorrect ? 'answer-incorrect' : ''}`}
        key={index} disabled={choice !== null} onClick={() => select(index)}>
        <span>{String.fromCharCode(65 + index)}. {option}</span>
        {correct && <strong className="answer-result">✓ {t('Correct answer')}{choice === index ? ` · ${t('Your choice')}` : ''}</strong>}
        {incorrect && <strong className="answer-result">✕ {t('Your choice')} · {t('Incorrect')}</strong>}
      </button>;
    })}
  </fieldset>;
}

export function QuestionView({
  question: q,
  index,
  onAnswer,
  saved = false,
  toggleSaved,
}: {
  question: Question;
  index: number;
  onAnswer: (correct: boolean, selectedIndex: number) => void;
  saved?: boolean;
  toggleSaved?: () => void;
}) {
  const [choice, setChoice] = useState<number | null>(null);
  const answered = useRef(false);
  const { t } = useLanguage();
  function select(option: number) {
    if (answered.current) return;
    answered.current = true;
    setChoice(option);
    onAnswer(option === q.answerIndex, option);
  }
  return <article className="practice-card">
    <header className="mcq-card-header">
      <p className="practice-meta">
        {t('Question')} {index + 1} · {t(q.subject)}{q.module ? ` / ${t(q.module)}` : ''} · {t(q.type === 'image' ? 'Image-based' : q.type)} · {t(q.difficulty)}
      </p>
      {toggleSaved && (
        <SaveHeartButton saved={saved} label={`saved MCQs: ${q.question}`} onToggle={toggleSaved} />
      )}
    </header>
    <QuestionOptions question={q} choice={choice} select={select} />
    {choice === null && <p className="practice-meta">{t('Select one answer to check it immediately.')}</p>}
    {choice !== null && <div className="practice-answer" role="status"><strong>{choice === q.answerIndex ? `${t('Correct')}.` : `${t('Incorrect')}.`} {t('Answer')}: {String.fromCharCode(65 + q.answerIndex)}. {q.options[q.answerIndex]}</strong><p>{q.explanation}</p></div>}
  </article>;
}
