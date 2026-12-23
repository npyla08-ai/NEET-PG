import { useEffect, useState } from 'react';
import audit from '../features/content/contentAudit.json';
import { catalog as defaultCatalog } from '../lib/catalog';
import { navigate, readStoredSectionFilter, saveStoredSectionFilter } from '../lib/routes';
import { contentRecords, curriculumBaseline, authoredLessons, downloadCoverage } from '../features/content/contentLibrary';
import { BackButton } from '../components/BackButton';
import type { PublicCatalog } from '../services/catalogApi';
import type { AuthSession } from '../features/auth/authStorage';
import { getUnitVerification } from '../features/review/medicalValidationStorage';

export function ContentLibraryPage({ onBack, catalog = defaultCatalog, authSession }: { onBack?: () => void; catalog?: PublicCatalog; authSession?: AuthSession }) {
 const isFaculty = authSession?.user?.role === 'faculty';
 const [section,setSection]=useState(() => readStoredSectionFilter('library')?.sectionId ?? 'S01');
 const [query,setQuery]=useState('');
 const [status,setStatus]=useState('all');
 const [view,setView]=useState<'lessons'|'revision'|'coverage'>('lessons');
 useEffect(() => {
   saveStoredSectionFilter('library', { sectionId: section });
 }, [section]);
 const visible=contentRecords.filter(r=>(!section||r.sectionId===section)&&(!query||`${r.title} ${r.unitId} ${r.candidateCompetencies.join(' ')}`.toLowerCase().includes(query.toLowerCase()))&&(status==='all'||r.status===status));
 const drafts=contentRecords.filter(r=>r.status==='draft');
 const foundations=authoredLessons.filter(l=>visible.some(r=>r.unitId===l.unitId));
 return <main className="main-content" id="main">{onBack && <BackButton onBack={onBack} />}<div className="eyebrow">PHASE 3 · ANATOMY CONTENT</div><h1>Anatomy Library</h1><p className="lead">Explore draft lessons, revise connected concepts, and see exactly what remains to be written and reviewed.</p>
 <div className="stat-row"><div className="stat"><strong>{drafts.length}</strong><span>Draft lessons</span></div><div className="stat"><strong>{contentRecords.length-drafts.length}</strong><span>Not yet drafted</span></div><div className="stat"><strong>{audit.summary.approvedUnits}</strong><span>Medically approved</span></div><div className="stat"><strong>{catalog.sections.length}</strong><span>Planned sections</span></div></div>
 <div className="notice">{authoredLessons.length} introductory chapter drafts plus 2 existing pilots. Draft availability does not establish full topic or competency coverage.</div>
 <nav className="learning-tabs" aria-label="Library views">{(['lessons','revision','coverage'] as const).map(v=><button key={v} aria-pressed={view===v} className={view===v?'selected':''} onClick={()=>setView(v)}>{{lessons:'Lessons',revision:'Revision maps',coverage:'Coverage report'}[v]}</button>)}</nav>
 <div className="library-filters"><label>Section<select aria-label="Section" value={section} onChange={e=>setSection(e.target.value)}><option value="">All sections</option>{catalog.sections.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label>Search lessons<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Topic, unit ID or candidate competency"/></label><label>Content status<select aria-label="Content status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="draft">Draft available</option><option value="not-drafted">Not yet drafted</option></select></label></div>
 <p role="status">{visible.length} matching units</p>
 {view==='lessons' && <div className="content-grid">{visible.map(r=>{
  const liveStatus = catalog?.units.find(u => u.id === r.unitId)?.status;
  const { verified } = getUnitVerification(r.unitId, liveStatus);
  return <article className="content-card" key={r.unitId}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}><span className="outline-tag">{r.status==='draft'?'Study lesson':'Upcoming topic'}</span>{verified && <span className="unit-verified-badge">✓ Verified</span>}</div><h2>{r.title}</h2><p className="muted small">{r.unitId}</p><p>{r.sessionCount} sessions · {r.referenceCount} references{verified ? ' · Medically verified' : isFaculty ? ' · Review pending' : ''}</p><button className="learning-control" onClick={()=>navigate(`/study/${encodeURIComponent(r.unitId)}`)}>{r.status==='draft'?'Open lesson':'Open topic'}</button></article>;
 })}</div>}
 {view==='revision' && <section><h2>Chapter revision maps</h2><p>Follow each chapter’s topics and recall points. These summarize introductory drafts; “high yield” here means editorial emphasis, not measured exam frequency.</p>{catalog.chapters.filter(ch=>foundations.some(l=>l.unitId.startsWith(ch.id+'-'))).map(ch=><article className="learning-pane revision-map" key={ch.id}><h3>{ch.title}</h3><ol>{foundations.filter(l=>l.unitId.startsWith(ch.id+'-')).map(l=><li key={l.unitId}><button className="text-button" onClick={()=>navigate(`/study/${l.unitId}`)}>{l.title}</button><ul>{l.takeaways.map(t=><li key={t}>{t}</li>)}</ul></li>)}</ol></article>)}{!foundations.length&&<p>No chapter revision map matches these filters. Other sections await expansion.</p>}</section>}
 {view==='coverage' && <section><h2>Coverage and review report</h2><p>Baseline: NMC 2024 Anatomy, {curriculumBaseline.expectedCompetencies} competencies. Only {curriculumBaseline.individuallyCheckedIds.length} IDs were individually checked for this batch; the remaining {curriculumBaseline.expectedCompetencies-curriculumBaseline.individuallyCheckedIds.length} are not individually inventoried in this checkout. No competency is certified complete.</p><p>Candidate mapping is an authoring aid. Current-curriculum reconciliation and reviewer evidence are required before any complete-coverage claim.</p><button className="learning-control" onClick={downloadCoverage}>Export all 293 units as CSV</button><div className="coverage-table"><table><caption>Filtered unit-level gaps</caption><thead><tr><th scope="col">Unit</th><th scope="col">Status</th><th scope="col">Candidate links</th><th scope="col">Outstanding work</th></tr></thead><tbody>{visible.map(r=><tr key={r.unitId}><th scope="row">{r.title}<br/><small>{r.unitId}</small></th><td>{r.status}</td><td>{r.candidateCompetencies.join(', ')||'Unmapped'}</td><td><ul>{r.gaps.map(g=><li key={g}>{g}</li>)}</ul></td></tr>)}</tbody></table></div></section>}
 {!visible.length&&view==='lessons'&&<p>No units match. Change the search or filters.</p>}
 </main>;
}
