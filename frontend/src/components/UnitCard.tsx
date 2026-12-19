import type { Unit } from '../lib/catalog';
import { chaptersById } from '../lib/catalog';
import { getUnitVerification } from '../features/review/medicalValidationStorage';
import { useLanguage } from '../features/i18n/translationContext';

type Props = { unit: Unit; saved: boolean; open: (id: string) => void; toggle: (id: string) => void };
export function UnitCard({ unit, saved, open, toggle }: Props) {
  const { t } = useLanguage();
  const { verified } = getUnitVerification(unit.id, unit.status);
  const chapterTitle = chaptersById.get(unit.chapterId)?.title;
  return <article className="unit-card"><button type="button" className="unit-open" onClick={() => open(unit.id)}><span className="unit-title">{t(unit.title)}</span><span className="unit-meta">{chapterTitle ? t(chapterTitle) : ''}</span><div className="unit-card-footer"><span className="unit-code">{unit.id}</span>{verified && <span className="unit-verified-badge" aria-label="Medically verified by faculty">✓ {t('Verified')}</span>}</div></button>
    <button type="button" className="bookmark-button" aria-pressed={saved} aria-label={`${saved ? 'Remove bookmark for' : 'Bookmark'} ${unit.title}`} onClick={() => toggle(unit.id)}>{saved ? '★' : '☆'}</button></article>;
}
