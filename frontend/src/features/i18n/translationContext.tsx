import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiUrl } from '../../lib/apiBase';

export type AppLanguage = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml';

export const APP_LANGUAGES: ReadonlyArray<{
  code: AppLanguage;
  name: string;
  nativeName: string;
}> = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు (Telugu)' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी (Hindi)' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ் (Tamil)' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം (Malayalam)' },
];

export const LANGUAGE_STORAGE_KEY = 'pg-notebook:language:v1';
const CACHE_STORAGE_PREFIX = 'pg-notebook:translations:v1';
const MAX_CACHED_ENTRIES = 2500;
const BATCH_CHUNK_SIZE = 50;

const SKIP_OBJECT_KEYS = new Set([
  'id',
  'unitId',
  'chapterId',
  'sectionId',
  'sessionId',
  'key',
  'video',
  'clipFile',
  'imageFile',
  'imageUrl',
  'audioUrl',
  'model',
  'reviewStatus',
  'generatedAt',
  'createdAt',
  'authoredOn',
  'accessedOn',
  'url',
  'pin',
  'pinId',
  'diagramType',
  'level',
  'state',
  'status',
  'storageMode',
  'token',
  'email',
  'color',
  'coords',
  'd',
  'paths',
  'dots',
  'target',
  'side',
  'type',
  'difficulty',
  'source',
  'tone',
]);

export function isTranslatableString(text: string, objectKey?: string): boolean {
  if (objectKey && SKIP_OBJECT_KEYS.has(objectKey)) return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2) return false;
  // Skip file paths, URLs, pure numbers, IDs, single tokens like A/B/C/D, timestamps, or CSS values
  if (/^(https?:\/\/|\/|media\/|medical-assets\/|#\/)/.test(trimmed)) return false;
  if (/\.(mp4|webm|webp|png|jpg|jpeg|svg|json|css)$/i.test(trimmed)) return false;
  if (/^ANAT-[A-Z0-9-]+$/i.test(trimmed)) return false;
  if (/^[0-9.:/%\s×°+−-]+$/.test(trimmed)) return false;
  if (/^[A-Za-z0-9_-]{1,2}$/.test(trimmed)) return false;
  return /[A-Za-z]/.test(trimmed);
}

export function collectTranslatableStrings(value: unknown, out: Set<string>, objectKey?: string): void {
  if (typeof value === 'string') {
    if (isTranslatableString(value, objectKey)) {
      out.add(value);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      collectTranslatableStrings(entry, out, objectKey);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SKIP_OBJECT_KEYS.has(k)) continue;
      collectTranslatableStrings(v, out, k);
    }
  }
}

export function applyTranslatedStrings<T>(
  value: T,
  lookup: (text: string) => string,
  objectKey?: string
): T {
  if (typeof value === 'string') {
    if (!isTranslatableString(value, objectKey)) return value;
    return lookup(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => applyTranslatedStrings(entry, lookup, objectKey)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const cloned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      cloned[k] = SKIP_OBJECT_KEYS.has(k) ? v : applyTranslatedStrings(v, lookup, k);
    }
    return cloned as T;
  }
  return value;
}

function readStoredLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw && APP_LANGUAGES.some((l) => l.code === raw)) {
      return raw as AppLanguage;
    }
  } catch {
    /* ignore storage unavailable */
  }
  return 'en';
}

function readLanguageCache(lang: AppLanguage): Record<string, string> {
  if (lang === 'en') return {};
  try {
    const raw = localStorage.getItem(`${CACHE_STORAGE_PREFIX}:${lang}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function writeLanguageCache(lang: AppLanguage, cache: Record<string, string>): void {
  if (lang === 'en') return;
  try {
    const entries = Object.entries(cache);
    const trimmed =
      entries.length > MAX_CACHED_ENTRIES
        ? Object.fromEntries(entries.slice(entries.length - MAX_CACHED_ENTRIES))
        : cache;
    localStorage.setItem(`${CACHE_STORAGE_PREFIX}:${lang}`, JSON.stringify(trimmed));
  } catch {
    /* ignore storage quota errors */
  }
}

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  translating: boolean;
  translationError: string;
  clearTranslationError: () => void;
  t: (text: string) => string;
  requestStrings: (texts: Iterable<string>) => void;
  cacheVersion: number;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  translating: false,
  translationError: '',
  clearTranslationError: () => {},
  t: (text: string) => text,
  requestStrings: () => {},
  cacheVersion: 0,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(readStoredLanguage);
  const [translating, setTranslating] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [cacheVersion, setCacheVersion] = useState(0);

  const cachesRef = useRef<Partial<Record<AppLanguage, Record<string, string>>>>({});
  const pendingRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());
  const failedRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<number | null>(null);
  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;

  const getLangCache = useCallback((lang: AppLanguage): Record<string, string> => {
    if (lang === 'en') return {};
    if (!cachesRef.current[lang]) {
      cachesRef.current[lang] = readLanguageCache(lang);
    }
    return cachesRef.current[lang]!;
  }, []);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    pendingRef.current.clear();
    inFlightRef.current.clear();
    failedRef.current.clear();
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    setTranslationError('');
    setTranslating(false);
    setLanguageState(nextLang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      /* ignore storage errors */
    }
    setCacheVersion((v) => v + 1);
  }, []);

  const flushQueue = useCallback(async () => {
    flushTimerRef.current = null;
    const targetLang = languageRef.current;
    if (targetLang === 'en') return;

    const currentCache = getLangCache(targetLang);
    const batch = Array.from(pendingRef.current).filter(
      (txt) => !currentCache[txt] && !inFlightRef.current.has(txt) && !failedRef.current.has(txt)
    );
    pendingRef.current.clear();
    if (batch.length === 0) return;

    batch.forEach((txt) => inFlightRef.current.add(txt));
    setTranslating(true);
    setTranslationError('');

    try {
      for (let i = 0; i < batch.length; i += BATCH_CHUNK_SIZE) {
        if (languageRef.current !== targetLang) break;
        const chunk = batch.slice(i, i + BATCH_CHUNK_SIZE);
        const response = await fetch(apiUrl('/api/translate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetLang, texts: chunk }),
        });
        const contentType = response.headers.get('Content-Type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('Translation API is unavailable on this deployment. Start Python backend with GEMINI_API_KEY.');
        }
        const body = (await response.json()) as { translations?: string[]; error?: string };
        if (!response.ok || !Array.isArray(body.translations) || body.translations.length !== chunk.length) {
          throw new Error(body.error || 'Translation request failed.');
        }
        const targetCache = getLangCache(targetLang);
        chunk.forEach((src, idx) => {
          targetCache[src] = body.translations![idx] || src;
        });
        writeLanguageCache(targetLang, targetCache);
        setCacheVersion((v) => v + 1);
      }
    } catch (err) {
      batch.forEach((txt) => failedRef.current.add(txt));
      setTranslationError(err instanceof Error ? err.message : 'Unable to translate right now.');
    } finally {
      batch.forEach((txt) => inFlightRef.current.delete(txt));
      if (inFlightRef.current.size === 0) {
        setTranslating(false);
      }
    }
  }, [getLangCache]);

  const requestStrings = useCallback(
    (texts: Iterable<string>) => {
      const targetLang = languageRef.current;
      if (targetLang === 'en') return;
      const cache = getLangCache(targetLang);
      let added = false;
      for (const txt of texts) {
        if (
          typeof txt === 'string' &&
          isTranslatableString(txt) &&
          !cache[txt] &&
          !inFlightRef.current.has(txt) &&
          !failedRef.current.has(txt) &&
          !pendingRef.current.has(txt)
        ) {
          pendingRef.current.add(txt);
          added = true;
        }
      }
      if (added && flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(() => {
          void flushQueue();
        }, 40);
      }
    },
    [flushQueue, getLangCache]
  );

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const t = useCallback(
    (text: string): string => {
      if (language === 'en' || !isTranslatableString(text)) return text;
      const cache = getLangCache(language);
      if (cache[text]) return cache[text];
      if (!inFlightRef.current.has(text) && !failedRef.current.has(text) && !pendingRef.current.has(text)) {
        pendingRef.current.add(text);
        if (flushTimerRef.current === null) {
          flushTimerRef.current = window.setTimeout(() => {
            void flushQueue();
          }, 40);
        }
      }
      return text;
    },
    // cacheVersion forces clean updates as translation batches resolve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, cacheVersion, flushQueue, getLangCache]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      translating,
      translationError,
      clearTranslationError: () => {
        failedRef.current.clear();
        setTranslationError('');
        setCacheVersion((v) => v + 1);
      },
      t,
      requestStrings,
      cacheVersion,
    }),
    [language, setLanguage, translating, translationError, t, requestStrings, cacheVersion]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

/**
 * Translates all readable strings in a structured lesson, MCQ, flashcard, spotter, or
 * animation dataset via Gemini without altering technical IDs, filenames, or coordinates.
 */
export function useTranslatedObject<T>(data: T): T {
  const { language, requestStrings, t, cacheVersion } = useLanguage();

  useEffect(() => {
    if (language === 'en') return;
    const needed = new Set<string>();
    collectTranslatableStrings(data, needed);
    if (needed.size > 0) {
      requestStrings(needed);
    }
  }, [language, data, requestStrings]);

  return useMemo(() => {
    if (language === 'en') return data;
    return applyTranslatedStrings(data, t);
    // cacheVersion intentionally triggers re-materialization as strings resolve
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, data, cacheVersion, t]);
}
