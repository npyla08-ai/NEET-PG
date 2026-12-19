import { useState } from 'react';
import type { BedsideScenario } from './contentLibrary';
import { useLanguage } from '../i18n/translationContext';

interface BedsideScenarioCardProps {
  scenario: BedsideScenario;
  index: number;
}

export function BedsideScenarioCard({ scenario, index }: BedsideScenarioCardProps) {
  const [showMechanism, setShowMechanism] = useState(false);
  const { t } = useLanguage();

  return (
    <article
      className="practice-card bedside-scenario-card"
      style={{
        border: '1px solid var(--border)',
        borderRadius: '14px',
        padding: '24px',
        margin: '20px 0',
        background: 'var(--surface)',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <span
          style={{
            background: '#0284c7',
            color: 'white',
            fontSize: '11px',
            fontWeight: 800,
            padding: '4px 9px',
            borderRadius: '6px',
            letterSpacing: '0.5px',
          }}
        >
          🩺 CLINICAL CASE {index + 1}
        </span>
        <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--ink)' }}>
          {showMechanism ? scenario.title : `Bedside Case ${index + 1} — Formulate Your Diagnosis`}
        </h3>
      </div>

      {/* Case Vignette */}
      <div
        style={{
          background: 'var(--surface-soft)',
          borderLeft: '4px solid #0284c7',
          padding: '14px 16px',
          borderRadius: '0 8px 8px 0',
          marginBottom: '16px',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 800, color: '#0284c7', letterSpacing: '0.6px', display: 'block', marginBottom: '4px' }}>
          PATIENT CASE VIGNETTE
        </span>
        <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--ink)' }}>
          {scenario.vignette}
        </p>
      </div>

      {/* Clinical Presentation & Physical Examination */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '16px' }}>
        <div style={{ background: 'var(--page)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
          <strong style={{ fontSize: '12px', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>
            🚩 {t('CHIEF PRESENTATION / SYMPTOMS:')}
          </strong>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: 'var(--ink)' }}>
            {scenario.presentation}
          </p>
        </div>

        <div style={{ background: 'var(--page)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
          <strong style={{ fontSize: '12px', color: 'var(--accent)', display: 'block', marginBottom: '4px' }}>
            🔍 {t('BEDSIDE PHYSICAL FINDINGS:')}
          </strong>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: 'var(--ink)' }}>
            {scenario.examinationFindings}
          </p>
        </div>
      </div>

      {/* Anatomical Explanation Toggle */}
      <div>
        <button
          type="button"
          className={showMechanism ? 'learning-control' : 'primary-action'}
          aria-expanded={showMechanism}
          style={{
            fontSize: '13px',
            padding: '9px 16px',
            borderRadius: '8px',
            marginBottom: showMechanism ? '12px' : 0,
            fontWeight: 700,
          }}
          onClick={() => setShowMechanism(!showMechanism)}
        >
          {showMechanism ? `▲ ${t('Hide Diagnosis & Explanation')}` : `▼ ${t('Reveal Diagnosis & Anatomical Mechanism')}`}
        </button>

        {showMechanism && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '6px' }}>
            <div
              style={{
                background: '#ecfdf5',
                border: '1px solid #10b981',
                borderRadius: '8px',
                padding: '12px 14px',
                color: '#065f46',
                fontSize: '13.5px',
                fontWeight: 700,
              }}
            >
              ✅ {t('Diagnosis:')} {scenario.title}
            </div>
            <div
              style={{
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
                borderRadius: '8px',
                padding: '14px',
              }}
            >
              <strong style={{ fontSize: '12px', color: 'var(--accent)', display: 'block', marginBottom: '4px' }}>
                🧠 {t('SURGICAL ANATOMICAL MECHANISM:')}
              </strong>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: 'var(--ink)' }}>
                {scenario.anatomicalMechanism}
              </p>
            </div>

            <div
              style={{
                borderLeft: '4px solid #ef4444',
                background: '#fef2f2',
                color: '#991b1b',
                padding: '12px 14px',
                borderRadius: '0 8px 8px 0',
                fontSize: '13px',
                lineHeight: 1.5,
              }}
            >
              <strong>⚠️ {t('Bedside Differential Trap / Exam Trap:')}</strong> {scenario.clinicalPitfall}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
