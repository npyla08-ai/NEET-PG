import bundledInventory from '../data/anatomy-plan.json';
import { readAuthSession } from '../features/auth/authStorage';
import { API_PREFIX, apiUrl } from '../lib/apiBase';

export type PublicCatalog = typeof bundledInventory;
export type CatalogSource = 'api' | 'offline';

export { API_PREFIX };

export function validateCatalog(value: unknown): value is PublicCatalog {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Partial<PublicCatalog>;
  if (!Array.isArray(obj.sections) || !Array.isArray(obj.chapters) || !Array.isArray(obj.units)) return false;
  if (obj.sections.length !== bundledInventory.sections.length ||
      obj.chapters.length !== bundledInventory.chapters.length ||
      obj.units.length !== bundledInventory.units.length) return false;
  const sections = new Map(obj.sections.map(section => [section?.id, section]));
  const chapters = new Map(obj.chapters.map(chapter => [chapter?.id, chapter]));
  const units = new Map(obj.units.map(unit => [unit?.id, unit]));
  if (sections.size !== obj.sections.length || chapters.size !== obj.chapters.length || units.size !== obj.units.length) return false;
  const sameIds = (expected: {id: string}[], actual: Map<string | undefined, unknown>) =>
    expected.every(item => actual.has(item.id));
  if (!sameIds(bundledInventory.sections, sections) ||
      !sameIds(bundledInventory.chapters, chapters) ||
      !sameIds(bundledInventory.units, units)) return false;
  return obj.sections.every(section => section && typeof section.title === 'string' && Array.isArray(section.chapterIds)) &&
    obj.chapters.every(chapter => chapter && sections.has(chapter.sectionId) && typeof chapter.title === 'string' && Array.isArray(chapter.unitIds)) &&
    obj.units.every(unit => unit && chapters.has(unit.chapterId) && typeof unit.title === 'string' &&
      typeof unit.grouping === 'string' && (unit.status === 'planning-unverified' || unit.status === 'medically-verified')) &&
    obj.sections.every(section => section.chapterIds.every(id => chapters.get(id)?.sectionId === section.id)) &&
    obj.chapters.every(chapter => chapter.unitIds.every(id => units.get(id)?.chapterId === chapter.id));
}

export async function verifyUnitPermanently(
  unitId: string,
  reviewerName: string = '',
  reviewerTitle: string = '',
  notes: string = ''
): Promise<{ status: string; unitId: string; newStatus: string }> {
  const session = readAuthSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  const response = await fetch(apiUrl(`${API_PREFIX}/catalog/verify-unit`), {
    method: 'POST',
    headers,
    body: JSON.stringify({ unitId, reviewerName, reviewerTitle, notes }),
  });
  if (!response.ok) {
    throw new Error(`Failed to permanently verify unit: HTTP ${response.status}`);
  }
  return response.json();
}

export async function fetchCatalog(signal?: AbortSignal): Promise<PublicCatalog> {
  const response = await fetch(apiUrl(`${API_PREFIX}/catalog`), { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Catalog service returned HTTP ${response.status}`);
  const value: unknown = await response.json();
  if (!validateCatalog(value)) throw new Error('Catalog service returned an inconsistent syllabus');
  return value;
}
