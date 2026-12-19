import React, { useState, type CSSProperties } from 'react';
import './welcome-card.js';
import { navigate } from '../../lib/routes';
import { assetUrl } from '../../lib/assets';
import {
  enterAsGuest,
  registerAccount,
  signInAccount,
  type AuthSession,
  type UserRole,
} from './authStorage';

import type { ThemeMode } from '../../lib/storage';

interface ChallengeProps extends React.HTMLAttributes<HTMLElement> {
  'image-src': string;
  onexploreanatomy: (event: Event) => void;
}

interface LoginPageProps {
  onAuthenticated: (session: AuthSession) => void;
  theme?: ThemeMode;
  toggleTheme?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onAuthenticated,
  theme = 'light',
  toggleTheme,
}) => {
  const [role, setRole] = useState<UserRole>('student');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function switchRole(nextRole: UserRole) {
    setRole(nextRole);
    setError(null);
  }

  function switchAuthMode(nextMode: 'signin' | 'signup') {
    setAuthMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const session =
        authMode === 'signup'
          ? await registerAccount({
              email,
              password,
              name,
              role,
              title,
              specialty,
            })
          : await signInAccount({
              email,
              password,
              role,
            });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your details.');
    } finally {
      setBusy(false);
    }
  }

  function handleGuest() {
    const session = enterAsGuest();
    onAuthenticated(session);
  }

  return (
    <>
    <div className="login-viewport">
      {/* Moving animated medical illustration background layers */}
      <div
        className="login-bg-stage"
        aria-hidden="true"
        style={{ '--login-bg-url': `url("${assetUrl('medical-assets/login_background.webp')}")` } as CSSProperties}
      >
        <div className="login-bg-band login-bg-band-top" />
        <div className="login-bg-band login-bg-band-bottom" />
      </div>

      {/* Theme toggle in corner */}
      {toggleTheme && (
        <button
          type="button"
          className="login-theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch theme (current: ${theme})`}
        >
          {theme === 'light' ? '📖 Study Mode' : theme === 'study' ? '☾ Dark' : '☀ Light'}
        </button>
      )}

      <main className="login-card" id="main">
        <div className="login-brand">
          <span className="brand-icon" aria-hidden="true">
            ✚
          </span>
          <div>
            <strong>PG Notebook</strong>
            <span className="login-subtitle">NEET-PG Clinical &amp; Anatomy Workspace</span>
          </div>
          <span className="login-free-pill">100% Free Access</span>
        </div>

        <h1 className="login-heading">
          {authMode === 'signin' ? 'Sign in to continue' : 'Create your workspace account'}
        </h1>
        <p className="login-lead">
          Choose your role below, or jump straight in with Guest mode — no sign-in required to study.
        </p>

        {/* Role Selector: Student vs Medical Reviewer / Faculty */}
        <div className="login-role-tabs" role="tablist" aria-label="Account role">
          <button
            type="button"
            role="tab"
            aria-selected={role === 'student'}
            className={`login-role-tab ${role === 'student' ? 'active' : ''}`}
            onClick={() => switchRole('student')}
          >
            <span className="role-emoji">🎓</span>
            <span>
              <strong>Student</strong>
              <small>Lessons, Spotters &amp; MCQs</small>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={role === 'faculty'}
            className={`login-role-tab ${role === 'faculty' ? 'active' : ''}`}
            onClick={() => switchRole('faculty')}
          >
            <span className="role-emoji">🩺</span>
            <span>
              <strong>Medical Reviewer / Faculty</strong>
              <small>Peer Review &amp; Auto-Fill</small>
            </span>
          </button>
        </div>

        {role === 'faculty' && (
          <div className="login-faculty-banner">
            ✓ Signing in as Faculty automatically pre-fills your <strong>Doctor&apos;s Name</strong> and{' '}
            <strong>Designation/Degree</strong> inside every subtopic validation box.
          </div>
        )}

        {/* Sign In vs Create Account Switcher */}
        <div className="login-mode-toggle" role="group" aria-label="Authentication mode">
          <button
            type="button"
            className={authMode === 'signin' ? 'selected' : ''}
            onClick={() => switchAuthMode('signin')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={authMode === 'signup' ? 'selected' : ''}
            onClick={() => switchAuthMode('signup')}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="login-form" autoComplete="on">
          {authMode === 'signup' && (
            <>
              <label className="login-field">
                <span>{role === 'faculty' ? "Doctor's Full Name" : 'Full Name'}</span>
                <input
                  id="login-name"
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'faculty' ? 'e.g. Dr. Rajesh Sharma' : 'e.g. Aarav Patel'}
                  autoComplete="name"
                />
              </label>

              <div className={role === 'faculty' ? 'login-field-row' : ''}>
                <label className="login-field">
                  <span>
                    {role === 'faculty' ? 'Designation / Degree' : 'Target Exam / Year (Optional)'}
                  </span>
                  <input
                    type="text"
                    required={role === 'faculty'}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      role === 'faculty'
                        ? 'e.g. MS (General Surgery) · Professor'
                        : 'e.g. NEET-PG 2027 / Final Year MBBS'
                    }
                  />
                </label>

                {role === 'faculty' && (
                  <label className="login-field">
                    <span>Specialty (Optional)</span>
                    <input
                      type="text"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="e.g. Clinical Anatomy"
                    />
                  </label>
                )}
              </div>
            </>
          )}

          <label className="login-field">
            <span>Email Address</span>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'faculty' ? 'doctor@hospital.org' : 'student@college.edu'}
              autoComplete="email"
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={authMode === 'signup' ? 'Create a password (min 6 characters)' : 'Enter your password'}
              autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
            />
          </label>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="login-submit-btn" disabled={busy}>
            {busy
              ? 'Please wait...'
              : authMode === 'signin'
                ? `Sign In as ${role === 'faculty' ? 'Medical Reviewer' : 'Student'}`
                : `Create ${role === 'faculty' ? 'Medical Reviewer' : 'Student'} Account`}
          </button>
        </form>

        <div className="login-divider">
          <span>or explore freely without an account</span>
        </div>

        <button
          type="button"
          className="login-guest-btn"
          onClick={handleGuest}
        >
          Continue as Guest (Free Access) →
        </button>

        <p className="login-storage-note">
          Synced with local SQLite when Python is running locally. In browser-only / static mode, accounts stay saved in this browser&apos;s storage (avoid Incognito or clearing site data).
        </p>
      </main>
    </div>
    <footer>
      {React.createElement<ChallengeProps>('pg-team-welcome', {
        'image-src': assetUrl('medical-assets/wrist-spotter.png'),
        onexploreanatomy(event: Event) {
          event.preventDefault();
          handleGuest();
          navigate('/anatomy');
        },
      })}
    </footer>
    </>
  );
};
