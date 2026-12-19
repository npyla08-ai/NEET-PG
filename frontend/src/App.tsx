import { useEffect, useState } from 'react';
import { SiteHeader } from './components/SiteHeader';
import { SideNavigation } from './components/SideNavigation';
import { GuestAuthModal } from './components/GuestLockNotice';
import { ContentLibraryPage } from './pages/ContentLibraryPage';
import { DashboardPage, YearWorkspacePage } from './pages/DashboardPage';
import { AnatomyPage } from './pages/AnatomyPage';
import { SavedPage } from './pages/SavedPage';
import { RecentPage } from './pages/RecentPage';
import { SettingsPage } from './pages/SettingsPage';
import { PracticePage } from './pages/PracticePage';
import { LearningPage } from './pages/LearningPage';
import { ProgressPage } from './pages/ProgressPage';
import { LoginPage } from './features/auth/LoginPage';
import { AUTH_SESSION_KEY, readAuthSession, signOutAuth, type AuthSession } from './features/auth/authStorage';
import { getActiveStudentKey } from './features/progress/progressStorage';
import { APP_LANGUAGES, useLanguage, useTranslatedObject } from './features/i18n/translationContext';
import { unitsById } from './lib/catalog';
import { useCatalog } from './hooks/useCatalog';
import { consumeResetRootFlag, navigate, readRoute } from './lib/routes';
import {
  THEME_KEY,
  bookmarkKeyForUser,
  recentKeyForUser,
  fetchUserState,
  saveUserStateRemote,
  readStoredIds,
  readTheme,
  type ThemeMode,
  saveStoredIds,
} from './lib/storage';
const validUnitIds = new Set(unitsById.keys());
function currentHash(): string {
  const hash = window.location.hash;
  return hash && hash !== '#' ? hash : '#/';
}
export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [historyStack, setHistoryStack] = useState<string[]>(() => [currentHash()]);
  const { catalog, source, loading, error, retry } = useCatalog();
  const translatedCatalog = useTranslatedObject(catalog);
  const { language, translating, translationError, clearTranslationError, t } = useLanguage();
  const [theme, setTheme] = useState<ThemeMode>(readTheme);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession>(readAuthSession);
  const [allowGuestLogin, setAllowGuestLogin] = useState(false);
  const [guestAuthPrompt, setGuestAuthPrompt] = useState<string | null>(null);
  const isGuest = !authSession.user;
  const activeUserKey = authSession.user ? getActiveStudentKey(authSession) : null;
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    activeUserKey ? readStoredIds(bookmarkKeyForUser(activeUserKey), validUnitIds) : []
  );
  const [recent, setRecent] = useState<string[]>(() =>
    activeUserKey ? readStoredIds(recentKeyForUser(activeUserKey), validUnitIds, 12) : []
  );
  const visibleBookmarks = isGuest ? [] : bookmarks;
  const visibleRecent = isGuest ? [] : recent;
  useEffect(() => {
    const onRoute = () => {
      const nextHash = currentHash();
      const nextRoute = readRoute();
      const currentSession = readAuthSession();
      if (
        nextRoute.page === 'login' &&
        (currentSession.user || (currentSession.isGuest && !allowGuestLogin))
      ) {
        window.history.replaceState(null, '', '#/');
        setRoute({ page: 'dashboard', unitId: null });
        setHistoryStack(['#/']);
        return;
      }
      if (nextRoute.page !== 'login' && allowGuestLogin) {
        setAllowGuestLogin(false);
      }
      setRoute(nextRoute);
      if (nextHash !== '#/login') {
        const shouldResetRoot = consumeResetRootFlag();
        setHistoryStack(previous => {
          if (shouldResetRoot) {
            return nextHash === '#/' ? ['#/'] : ['#/', nextHash];
          }
          const existingIndex = previous.indexOf(nextHash);
          if (existingIndex !== -1) {
            return previous.slice(0, existingIndex + 1);
          }
          return [...previous.slice(-29), nextHash];
        });
      } else {
        consumeResetRootFlag();
      }
    };
    window.addEventListener('hashchange', onRoute);
    return () => window.removeEventListener('hashchange', onRoute);
  }, [allowGuestLogin]);

  // Keep auth session synchronized across multiple open tabs on the same browser.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === AUTH_SESSION_KEY) {
        setAuthSession(readAuthSession());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Isolate and sync bookmarks/recent state whenever the signed-in user changes.
  useEffect(() => {
    if (!activeUserKey) {
      setBookmarks([]);
      setRecent([]);
      return;
    }
    let active = true;
    const localBookmarks = readStoredIds(bookmarkKeyForUser(activeUserKey), validUnitIds);
    const localRecent = readStoredIds(recentKeyForUser(activeUserKey), validUnitIds, 12);
    setBookmarks(localBookmarks);
    setRecent(localRecent);

    fetchUserState().then(remote => {
      if (!active || !remote) return;
      const mergedBookmarks = [...new Set([
        ...localBookmarks,
        ...remote.bookmarks.filter(id => validUnitIds.has(id)),
      ])];
      const mergedRecent = [...new Set([
        ...localRecent,
        ...remote.recent.filter(id => validUnitIds.has(id)),
      ])].slice(0, 12);
      saveStoredIds(bookmarkKeyForUser(activeUserKey), mergedBookmarks);
      saveStoredIds(recentKeyForUser(activeUserKey), mergedRecent);
      setBookmarks(mergedBookmarks);
      setRecent(mergedRecent);
      if (
        mergedBookmarks.length !== remote.bookmarks.length ||
        mergedRecent.length !== remote.recent.length
      ) {
        void saveUserStateRemote({ bookmarks: mergedBookmarks, recent: mergedRecent });
      }
    });
    return () => { active = false; };
  }, [activeUserKey]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage unavailable */ }
  }, [theme]);

  function cycleTheme() {
    setTheme((prev) => (prev === 'light' ? 'study' : prev === 'study' ? 'dark' : 'light'));
  }
  // Track topic changes from direct links as well as Previous/Next buttons (signed-in accounts only).
  useEffect(() => {
    if (isGuest || !activeUserKey || !route.unitId || !validUnitIds.has(route.unitId)) return;
    setRecent(previous => {
      const next = [route.unitId!, ...previous.filter(id => id !== route.unitId)].slice(0, 12);
      saveStoredIds(recentKeyForUser(activeUserKey), next);
      void saveUserStateRemote({ recent: next });
      return next;
    });
  }, [route.unitId, isGuest, activeUserKey]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route.page, route.page === 'learning' ? route.unitId : null]);
  function toggleBookmark(id: string) {
    if (isGuest || !activeUserKey) {
      setGuestAuthPrompt('save and bookmark lessons');
      return;
    }
    setBookmarks(previous => {
      const next = previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id];
      saveStoredIds(bookmarkKeyForUser(activeUserKey), next);
      void saveUserStateRemote({ bookmarks: next });
      return next;
    });
  }
  function openUnit(id: string) {
    navigate(`/study/${encodeURIComponent(id)}`);
  }
  function goBack() {
    if (route.page === 'dashboard') return;
    let target = '#/';
    let nextStack: string[] = ['#/'];
    if (historyStack.length > 1) {
      const candidateStack = historyStack.slice(0, -1);
      const candidate = candidateStack[candidateStack.length - 1];
      if (candidate && candidate !== '#/login') {
        target = candidate;
        nextStack = candidateStack;
      }
    }
    window.history.replaceState(null, '', target);
    setHistoryStack(nextStack);
    setRoute(readRoute());
  }
  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function handleAuthenticated(nextSession: AuthSession) {
    setAllowGuestLogin(false);
    setAuthSession(nextSession);
    if (route.page === 'login') {
      window.history.replaceState(null, '', '#/');
      setRoute({ page: 'dashboard', unitId: null });
      setHistoryStack(['#/']);
    }
  }
  async function handleSignOut() {
    setAllowGuestLogin(false);
    const next = await signOutAuth();
    setAuthSession(next);
    window.history.replaceState(null, '', '#/login');
    setRoute({ page: 'login', unitId: null });
    setHistoryStack(['#/login']);
  }
  function handleOpenLogin() {
    setAllowGuestLogin(true);
    navigate('/login');
  }

  const showLoginScreen =
    !authSession.hasEntered ||
    (route.page === 'login' && !authSession.user && allowGuestLogin);

  if (showLoginScreen) {
    return (
      <LoginPage
        onAuthenticated={handleAuthenticated}
        theme={theme}
        toggleTheme={cycleTheme}
      />
    );
  }

  function collapseMenu() {
    setMenuOpen(false);
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); const main = document.getElementById('main'); main?.setAttribute('tabindex', '-1'); main?.focus(); main?.scrollIntoView(); }}>Skip to main content</a>
    <SiteHeader
      authSession={authSession}
      onOpenLogin={handleOpenLogin}
    />
    <div className="workspace">
      {language !== 'en' && (translating || translationError) && (
        <div className={`lang-banner ${translationError ? 'error' : ''}`} role="status">
          <span>
            {translationError
              ? `Translation paused: ${translationError}`
              : `🌐 Translating content to ${APP_LANGUAGES.find((l) => l.code === language)?.nativeName ?? language} (keeping medical terms in brackets)…`}
          </span>
          {translationError && (
            <button type="button" className="secondary-action" onClick={clearTranslationError}>
              Retry
            </button>
          )}
        </div>
      )}
      <SideNavigation
        page={route.page}
        savedCount={visibleBookmarks.length}
        isGuest={isGuest}
        isOpen={menuOpen}
        onOpen={() => setMenuOpen(true)}
        onCollapse={collapseMenu}
      />
      {route.page === 'library' && <ContentLibraryPage key={activeUserKey ?? 'guest'} onBack={goBack} catalog={translatedCatalog} authSession={authSession} />}
      {route.page === 'dashboard' && <DashboardPage key={activeUserKey ?? 'guest'} savedCount={visibleBookmarks.length} recentCount={visibleRecent.length} isGuest={isGuest} onOpenLogin={handleOpenLogin} />}
      {route.page === 'year' && <YearWorkspacePage key={`${activeUserKey ?? 'guest'}:${route.yearId ?? '1'}`} yearId={route.yearId} savedCount={visibleBookmarks.length} recentCount={visibleRecent.length} isGuest={isGuest} onOpenLogin={handleOpenLogin} onRequireAuth={setGuestAuthPrompt} onBack={goBack} />}
      {(route.page === 'mcqs' || route.page === 'flashcards') && <PracticePage key={`${activeUserKey ?? 'guest'}:${route.page}:${route.unitId ?? route.subject ?? 'general'}`} kind={route.page} unitId={route.unitId} initialSubject={route.subject} onBack={goBack} isGuest={isGuest} onOpenLogin={handleOpenLogin} />}
      {route.page === 'learning' && <LearningPage key={`${activeUserKey ?? 'guest'}:${route.unitId ?? 'none'}`} unitId={route.unitId} onBack={goBack} authSession={authSession} catalog={translatedCatalog} onCatalogRefresh={retry} onOpenLogin={handleOpenLogin} onRequireAuth={setGuestAuthPrompt} />}
      {route.page === 'anatomy' && <AnatomyPage key={activeUserKey ?? 'guest'} catalog={translatedCatalog} source={source} loading={loading} error={error} retry={retry} unitId={route.unitId} bookmarks={visibleBookmarks} toggle={toggleBookmark} open={openUnit} onBack={goBack} />}
      {route.page === 'progress' && <ProgressPage key={activeUserKey ?? 'guest'} onBack={goBack} isGuest={isGuest} onOpenLogin={handleOpenLogin} />}
      {route.page === 'saved' && <SavedPage key={activeUserKey ?? 'guest'} bookmarks={visibleBookmarks} toggle={toggleBookmark} open={openUnit} onBack={goBack} catalog={translatedCatalog} isGuest={isGuest} onOpenLogin={handleOpenLogin} />}
      {route.page === 'recent' && <RecentPage key={activeUserKey ?? 'guest'} recent={visibleRecent} bookmarks={visibleBookmarks} toggle={toggleBookmark} open={openUnit} onBack={goBack} catalog={translatedCatalog} />}
      {route.page === 'settings' && <SettingsPage key={activeUserKey ?? 'guest'} theme={theme} setTheme={setTheme} onBack={goBack} authSession={authSession} onOpenLogin={handleOpenLogin} onSignOut={handleSignOut} onSessionUpdated={setAuthSession} />}
    </div>
    <GuestAuthModal
      open={Boolean(guestAuthPrompt)}
      featureName={guestAuthPrompt ?? ''}
      onSignIn={() => {
        setGuestAuthPrompt(null);
        handleOpenLogin();
      }}
      onClose={() => setGuestAuthPrompt(null)}
    />
    <footer className="site-footer"><span aria-hidden="true" /><button type="button" className="back-to-top-button no-print" onClick={scrollToTop} aria-label="Back to top of page">↑ {t('Back to top')}</button></footer>
  </div>;
}
