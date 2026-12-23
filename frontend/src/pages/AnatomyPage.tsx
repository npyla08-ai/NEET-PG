import { useEffect, useMemo, useState } from 'react';
import { chaptersById, sectionsById, unitsById } from '../lib/catalog';
import { readStoredSectionFilter, saveStoredSectionFilter } from '../lib/routes';
import type { PublicCatalog, CatalogSource } from '../services/catalogApi';
import { UnitList } from '../components/UnitList';
import { CatalogConnection } from '../components/CatalogConnection';
import { BackButton } from '../components/BackButton';
import { useLanguage } from '../features/i18n/translationContext';
type Props = { catalog: PublicCatalog; source: CatalogSource; loading: boolean; error: string | null; retry: () => void; unitId: string | null; bookmarks: string[]; toggle: (id: string) => void; open: (id: string) => void; onBack?: () => void };
const PAGE_SIZE = 24;
export function AnatomyPage({ catalog, source, loading, error, retry, unitId, bookmarks, toggle, open, onBack }: Props) {
  const { t } = useLanguage();
  const selected = unitId ? unitsById.get(unitId) : undefined;
  const initialSection = selected ? chaptersById.get(selected.chapterId)?.sectionId : undefined;
  const savedFilter = !initialSection ? readStoredSectionFilter('anatomy') : null;
  const validSectionIds = useMemo(() => new Set(catalog.sections.map(s => s.id)), [catalog.sections]);
  const fallbackSection = savedFilter && validSectionIds.has(savedFilter.sectionId) ? savedFilter.sectionId : (catalog.sections[0]?.id ?? '');
  const [sectionId, setSectionId] = useState(initialSection ?? fallbackSection);
  const [chapterId, setChapterId] = useState(initialSection ? 'all' : (savedFilter?.chapterId ?? 'all'));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(initialSection ? 1 : (savedFilter?.page ?? 1));
  // Opening a topic link after the page mounted must update the syllabus filters too.
  useEffect(() => {
    if (!selected) return;
    const parent = chaptersById.get(selected.chapterId);
    if (!parent) return;
    setSectionId(parent.sectionId);
    setChapterId(parent.id);
    setSearch('');
    setPage(1);
  }, [unitId]);
  useEffect(() => {
    saveStoredSectionFilter('anatomy', { sectionId, chapterId, page });
  }, [sectionId, chapterId, page]);
  const chapters = catalog.chapters.filter(ch => ch.sectionId === sectionId);
  const filtered = useMemo(() => catalog.units.filter(unit => {
    const chapter = chaptersById.get(unit.chapterId);
    const sec = chapter ? sectionsById.get(chapter.sectionId) : undefined;
    const needle = search.trim().toLowerCase();
    if (needle) return [unit.title, unit.id, chapter?.title, sec?.title].some(value => value?.toLowerCase().includes(needle));
    return chapter?.sectionId === sectionId && (chapterId === 'all' || chapterId === unit.chapterId);
  }), [sectionId, chapterId, search, catalog.units]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  return <main className="main-content" id="main">{onBack && <BackButton onBack={onBack} />}<div className="eyebrow">{t('ANATOMY · PLANNING INVENTORY')}</div><h1>{t('Explore Anatomy')}</h1>
    <p className="lead">{t('Explore sections, chapters and planned units. A title does not yet mean a finished lesson exists.')}</p>
    <CatalogConnection source={source} loading={loading} error={error} retry={retry} />
    <div className="filters"><div className="field"><label htmlFor="search">{t('Search all units')}</label><input id="search" type="search" placeholder="e.g. brachial plexus" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></div>
      <div className="field"><label htmlFor="section">{t('Section')}</label><select id="section" value={sectionId} onChange={e => { setSectionId(e.target.value); setChapterId('all'); setPage(1); }} >{catalog.sections.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div></div>
    {!search && <div className="field" style={{ maxWidth: 420, marginBottom: 20 }}><label htmlFor="chapter">{t('Chapter')}</label><select id="chapter" value={chapterId} onChange={e => {setChapterId(e.target.value);setPage(1);}}><option value="all">{t('All chapters')}</option>{chapters.map(ch => <option key={ch.id} value={ch.id}>{ch.title}</option>)}</select></div>}
    <div className="section-title"><h2>{t('Learning units')}</h2><span className="results-count">{filtered.length} {t('results')}</span></div>
    <UnitList units={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)} bookmarks={bookmarks} toggle={toggle} open={open} empty={t('No matching units found.')} />
    {pages > 1 && <nav className="pagination" aria-label="Results pages"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>← {t('Previous')}</button><span>{t('Page')} {currentPage} / {pages}</span><button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t('Next')} →</button></nav>}
    </main>;
}
