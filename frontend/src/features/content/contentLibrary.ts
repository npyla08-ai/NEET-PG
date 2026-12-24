import drafts from './foundationLessons.json';
import upperLimbDrafts from './upperLimbLessons.json';
import lowerLimbDrafts from './lowerLimbLessons.json';
import thoraxDrafts from './thoraxLessons.json';
import abdomenDrafts from './abdomenLessons.json';
import pelvisPerineumDrafts from './pelvisPerineumLessons.json';
import headNeckDrafts from './headNeckLessons.json';
import neuroanatomyDrafts from './neuroanatomyLessons.json';
import { catalog, locationFor } from '../../lib/catalog';
import { lessonPrototypes } from '../learning/prototypeLessons';
import { getLessonDraft, draftMetadata } from '../learning/lessonDrafts';

export type BedsideScenario = {
  id: string;
  title: string;
  vignette: string;
  presentation: string;
  examinationFindings: string;
  anatomicalMechanism: string;
  clinicalPitfall: string;
};

export type SpotterPin = {
  id: string;
  label: string;
  x: number;
  y: number;
  targetName: string;
};

export type SpotterStation = {
  stationNumber: number;
  pinId: string;
  prompt: string;
  identification: string;
  keyFeatures: string[];
  clinicalQuestion: string;
  clinicalAnswer: string;
  examPearl: string;
};

export type SpotterSet = {
  diagramTitle: string;
  diagramDescription: string;
  /** Renderer identifier (for example 'svg-axilla', 'svg-planes', or 'image'). */
  diagramType: string;
  imageUrl?: string;
  pins: SpotterPin[];
  stations: SpotterStation[];
};

export type ClinicalPearl = {
  title: string;
  category: 'Surgical Space' | 'Anesthesia / Block' | 'Pathology / Trauma' | 'Exam Trap' | string;
  summary: string;
  pearl: string;
};

export type LessonTable = {
  caption?: string;
  headers: string[];
  rows: string[][];
};

export type FoundationLesson = {
  unitId: string;
  title: string;
  version: string;
  authoredOn: string;
  reviewStatus: string;
  reviewer: string | null;
  prerequisites: string[];
  candidateCompetencies: string[];
  coverageGaps: string[];
  figureIds: string[];
  sessions: Array<{
    id: string;
    heading: string;
    objective: string;
    text: string;
    keyPoints?: string[];
    table?: LessonTable;
    clinicalCorrelation?: string;
    highYieldTrap?: string;
  }>;
  takeaways: string[];
  recall: {
    question: string;
    answer: string;
  };
  references: Array<{
    title: string;
    url: string;
    accessedOn: string;
  }>;
  bedsideScenarios?: BedsideScenario[];
  spotterSet?: SpotterSet;
  clinicalPearls?: ClinicalPearl[];
};

export const foundationLessons: FoundationLesson[] = drafts;
export const authoredLessons: FoundationLesson[] = [...foundationLessons, ...upperLimbDrafts, ...lowerLimbDrafts, ...thoraxDrafts, ...abdomenDrafts, ...pelvisPerineumDrafts, ...headNeckDrafts, ...neuroanatomyDrafts];
export const foundationById = new Map(authoredLessons.map(lesson => [lesson.unitId, lesson]));
export const curriculumBaseline = { expectedCompetencies: 413, individuallyCheckedIds: ['AN1.1','AN1.2','AN2.1','AN2.2','AN2.3','AN2.4','AN2.5','AN2.6'], year: 2024 };
export type ContentRecord = {
  unitId: string; title: string; sectionId: string; chapterId: string;
  status: 'draft' | 'not-drafted'; version: string; sessionCount: number;
  candidateCompetencies: string[]; gaps: string[]; referenceCount: number;
};
export const contentRecords: ContentRecord[] = catalog.units.map(unit => {
  const lesson = foundationById.get(unit.id);
  const pilot = lessonPrototypes[unit.id];
  return {
    unitId: unit.id, title: unit.title, sectionId: locationFor(unit).section?.id ?? '', chapterId: unit.chapterId,
    status: lesson || pilot ? 'draft' : 'not-drafted', version: lesson?.version ?? (pilot ? draftMetadata.version : ''),
    sessionCount: lesson?.sessions.length ?? pilot?.sessions.length ?? 0,
    candidateCompetencies: lesson?.candidateCompetencies ?? [],
    gaps: lesson?.coverageGaps ?? (pilot ? ['Expand pilot content and obtain qualified medical review.','Validate figures and complete competency mapping.'] : ['Author the full lesson, references and revision material.','Map competencies and obtain medical review.']),
    referenceCount: lesson?.references.length ?? (pilot ? new Set(pilot.sessions.flatMap(session => getLessonDraft(unit.id, session.id)?.references.map(ref => ref.url) ?? [])).size : 0),
  };
});
export function csvCell(value: string | number) {
  const text = String(value);
  // Avoid spreadsheet formula execution when a future title begins with a formula prefix.
  return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
}
export function coverageCsv(records = contentRecords) {
  return [['Unit ID','Title','Section','Chapter','Content status','Version','Sessions','References','Candidate competencies (not verified)','Coverage gaps'], ...records.map(r => [r.unitId,r.title,r.sectionId,r.chapterId,r.status,r.version,r.sessionCount,r.referenceCount,r.candidateCompetencies.join('; '),r.gaps.join(' | ')])].map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function downloadCoverage() {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + coverageCsv()], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pg-notebook-anatomy-coverage.csv';
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
