import type { ClinicalPearl } from './contentLibrary';
import { useLanguage } from '../i18n/translationContext';

interface ClinicalPearlsCardProps {
  pearls: ClinicalPearl[];
}

export function ClinicalPearlsCard({ pearls }: ClinicalPearlsCardProps) {
  const { t } = useLanguage();
  if (!pearls || pearls.length === 0) return null;

  return (
    <section className="learning-pane clinical-pearls-section" style={{ marginTop: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <span style={{ fontSize: '20px' }}>💡</span>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', color: 'var(--ink)' }}>{t('High-Yield Clinical Pearls & Exam Traps')}</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--muted)' }}>
            {t('High-frequency NEET-PG surgical spaces, fascial planes, and clinical differentials.')}
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: '16px' }}>
        {pearls.map((item, idx) => {
          const isExamTrap = item.category === 'Exam Trap';
          const isBlock = item.category === 'Anesthesia / Block';
          const badgeColor = isExamTrap ? '#dc2626' : isBlock ? '#0284c7' : '#059669';
          const badgeBg = isExamTrap ? '#fee2e2' : isBlock ? '#e0f2fe' : '#d1fae5';

          return (
            <div
              key={idx}
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    background: badgeBg,
                    color: badgeColor,
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '6px',
                  }}
                >
                  {t(item.category)}
                </span>
              </div>
              <strong style={{ fontSize: '15px', color: 'var(--ink)' }}>{t(item.title)}</strong>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--muted)', lineHeight: 1.5 }}>{t(item.summary)}</p>
              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border)',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  color: 'var(--ink)',
                }}
              >
                {t(item.pearl)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
