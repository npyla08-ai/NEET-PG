import { useState } from 'react';
import type { SpotterSet } from './contentLibrary';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

interface LessonSpotterLabProps {
  unitId: string;
  unitTitle: string;
  spotterSet: SpotterSet;
}

export function LessonSpotterLab({ unitId, unitTitle, spotterSet }: LessonSpotterLabProps) {
  const { t } = useLanguage();
  const translatedSpotterSet = useTranslatedObject(spotterSet);
  const translatedUnitTitle = t(unitTitle);
  const stations = translatedSpotterSet.stations;
  const pins = translatedSpotterSet.pins;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [seenIds, setSeenIds] = useState<Set<string>>(() =>
    new Set(stations[0] ? [stations[0].pinId] : [])
  );
  const [revealed, setRevealed] = useState(false);

  const currentStation = stations[selectedIndex] ?? stations[0];
  const currentPin = pins.find((p) => p.id === currentStation?.pinId) ?? pins[selectedIndex];

  function selectStation(index: number) {
    setSelectedIndex(index);
    setRevealed(false);
    const st = stations[index];
    if (st) {
      setSeenIds((prev) => new Set([...prev, st.pinId]));
    }
  }

  if (!currentStation) return null;

  return (
    <div className="embedded-spotter-lab">
      <div className="embedded-spotter-header">
        <div>
          <span className="eyebrow">{unitId} · {t('PRACTICAL OSPE SPOTTER LAB')}</span>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px' }}>{translatedSpotterSet.diagramTitle || translatedUnitTitle}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            {translatedSpotterSet.diagramDescription}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '20px',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {seenIds.size} / {stations.length} {t('Stations Explored')}
          </span>
        </div>
      </div>

      <div className="embedded-spotter-grid">
        <section className="embedded-spotter-stage" aria-label="Interactive specimen spotter stage">
          <div className="embedded-spotter-stage-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
              <span style={{ color: '#e2e8f0', fontSize: '12px', fontWeight: 700 }}>
                {t('Select a pin')} ({pins.map((p) => p.label).join('–')}) {t('for OSPE active recall')}
              </span>
            </div>
            <span style={{ color: '#94a3b8', fontSize: '11.5px', fontWeight: 600 }}>
              {t('Blind Spotter Mode')}
            </span>
          </div>

          <div
            className="embedded-spotter-viewport"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: '580px',
                aspectRatio: '16 / 11',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                background: 'radial-gradient(circle at 50% 42%, #132933 0%, #091319 100%)',
              }}
            >
              {renderPlateArtwork(spotterSet.diagramType, unitId)}

              {pins.map((pin, idx) => {
                const isSelected = currentStation.pinId === pin.id;
                const isVisited = seenIds.has(pin.id);
                return (
                  <button
                    key={pin.id}
                    type="button"
                    aria-label={`Select Spotter Pin ${pin.label}`}
                    aria-pressed={isSelected}
                    onClick={() => selectStation(idx)}
                    className={`spotter-pin-dot ${isVisited ? 'visited' : ''} ${isSelected ? 'selected' : ''}`}
                    style={{
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                    }}
                  >
                    {pin.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="embedded-spotter-stage-bar">
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {pins.map((pin, idx) => {
                const isSelected = currentStation.pinId === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => selectStation(idx)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: isSelected ? '1px solid #5eead4' : '1px solid rgba(255,255,255,0.16)',
                      background: isSelected ? '#0f766e' : 'rgba(255,255,255,0.06)',
                      color: '#f8fafc',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Pin {pin.label}
                  </button>
                );
              })}
            </div>
            <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>
              {t('Station')} {currentStation.stationNumber} / {stations.length}
            </span>
          </div>
        </section>

        <aside className="embedded-spotter-detail" aria-label="OSPE station question and answer">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <span
              style={{
                background: 'var(--accent)',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: '6px',
              }}
            >
              PIN {currentPin?.label || currentStation.stationNumber} · {t('OSPE STATION')} {currentStation.stationNumber}
            </span>
            <span className="muted" style={{ fontSize: '11.5px', fontWeight: 700 }}>
              {revealed ? currentStation.identification : t('Active Recall (Unrevealed)')}
            </span>
          </div>

          <div
            style={{
              padding: '14px',
              borderRadius: '10px',
              background: 'var(--surface-soft)',
              border: '1px solid var(--border)',
              marginBottom: '14px',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--accent)', letterSpacing: '0.06em', marginBottom: '6px' }}>
              {t('PRACTICAL OSPE / SPOTTER PROMPT')}
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13.5px', lineHeight: 1.55, color: 'var(--ink)', fontWeight: 550 }}>
              {currentStation.prompt}
            </p>

            <button
              type="button"
              className="primary-action"
              onClick={() => setRevealed((prev) => !prev)}
              style={{ fontSize: '12px', padding: '9px 12px', borderRadius: '6px', width: '100%', fontWeight: 700 }}
            >
              {revealed ? t('Hide Identification & Viva Points') : t('Reveal Identification & Viva Points')}
            </button>

            {revealed && (
              <div
                style={{
                  marginTop: '10px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: '#ecfdf5',
                  border: '1px solid #10b981',
                  color: '#065f46',
                  fontSize: '13px',
                  lineHeight: 1.55,
                }}
              >
                <strong>{t('Identified Structure:')}</strong>
                <p style={{ margin: '4px 0 0', fontWeight: 700 }}>{currentStation.identification}</p>
              </div>
            )}
          </div>

          {!revealed ? (
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                border: '1px dashed var(--border)',
                color: 'var(--muted)',
                fontSize: '12.5px',
                lineHeight: 1.55,
                marginBottom: '14px',
              }}
            >
              💡 <strong>{t('OSPE Active Recall:')}</strong> {t('Mentally identify Pin')} <strong>{currentPin?.label}</strong>{t(', its tissue/neurovascular relations, and its clinical viva sign before clicking')} <em>{t('Reveal Identification & Viva Points')}</em>.
            </div>
          ) : (
            <>
              <div style={{ marginBottom: '12px' }}>
                <h4 style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.08em', margin: '0 0 6px' }}>
                  {t('KEY SPOTTER FEATURES')}
                </h4>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.55, color: 'var(--ink)' }}>
                  {currentStation.keyFeatures.map((feat, idx) => (
                    <li key={idx} style={{ marginBottom: '4px' }}>
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  padding: '11px 12px',
                  borderRadius: '8px',
                  background: 'var(--surface-soft)',
                  border: '1px solid var(--border)',
                  marginBottom: '12px',
                  fontSize: '12.5px',
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ display: 'block', fontSize: '11px', color: 'var(--accent)', marginBottom: '4px' }}>
                  🎤 {t('VIVA FOLLOW-UP QUESTION')}
                </strong>
                <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{currentStation.clinicalQuestion}</p>
                <p style={{ margin: 0, color: 'var(--muted)' }}>{currentStation.clinicalAnswer}</p>
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: '#fffbeb',
                  borderLeft: '4px solid #f59e0b',
                  color: '#92400e',
                  fontSize: '12px',
                  lineHeight: 1.45,
                  marginBottom: '14px',
                }}
              >
                <strong style={{ display: 'block', fontSize: '10.5px', letterSpacing: '0.06em', marginBottom: '2px' }}>
                  ⚠️ {t('EXAM PEARL / TRAP')}
                </strong>
                {currentStation.examPearl}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="learning-control"
              disabled={selectedIndex === 0}
              onClick={() => selectStation(selectedIndex - 1)}
              style={{ flex: 1, fontSize: '12px' }}
            >
              ← {t('Previous Pin')}
            </button>
            <button
              type="button"
              className="learning-control"
              disabled={selectedIndex === stations.length - 1}
              onClick={() => selectStation(selectedIndex + 1)}
              style={{ flex: 1, fontSize: '12px' }}
            >
              {t('Next Pin')} →
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function renderPlateArtwork(diagramType: string, unitId: string) {
  const ch = unitId.slice(0, 12);
  if (diagramType === 'svg-planes' || ch === 'ANAT-S01-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        <defs>
          <pattern id="grid1" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="600" height="412" fill="url(#grid1)" />
        {/* Stylized coronal & sagittal anatomical silhouette plate */}
        <ellipse cx="300" cy="70" rx="38" ry="44" fill="rgba(94,234,212,0.12)" stroke="#2dd4bf" strokeWidth="2" />
        <path d="M225 130 Q300 112 375 130 L395 245 L350 250 L345 375 H255 L250 250 L205 245 Z" fill="rgba(94,234,212,0.09)" stroke="#2dd4bf" strokeWidth="2" />
        <line x1="300" y1="20" x2="300" y2="392" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6 5" />
        <line x1="140" y1="168" x2="460" y2="168" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 5" />
        <line x1="170" y1="238" x2="430" y2="238" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 4" />
        <line x1="190" y1="295" x2="410" y2="295" stroke="#a78bfa" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S01-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Polarized epithelial & matrix histological plate */}
        <rect x="60" y="290" width="480" height="36" rx="8" fill="rgba(245,158,11,0.2)" stroke="#f59e0b" strokeWidth="2" />
        <rect x="85" y="100" width="125" height="186" rx="14" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeWidth="2.5" />
        <rect x="235" y="100" width="130" height="186" rx="14" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="390" y="100" width="125" height="186" rx="14" fill="rgba(167,139,250,0.14)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="147" cy="200" r="24" fill="rgba(45,212,191,0.28)" />
        <circle cx="300" cy="200" r="24" fill="rgba(56,189,248,0.28)" />
        <circle cx="452" cy="200" r="24" fill="rgba(167,139,250,0.28)" />
        <path d="M95 100 Q112 72 130 100 Q147 72 165 100 Q182 72 200 100" fill="none" stroke="#5eead4" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S01-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Long bone specimen coronal section */}
        <path d="M225 46 C225 18,375 18,375 46 C375 76,348 92,348 122 L348 300 C348 330,375 344,375 372 C375 398,225 398,225 372 C225 344,252 330,252 300 L252 122 C252 92,225 76,225 46 Z" fill="rgba(226,232,240,0.1)" stroke="#e2e8f0" strokeWidth="3" />
        <line x1="234" y1="96" x2="366" y2="96" stroke="#f59e0b" strokeWidth="6" />
        <rect x="275" y="135" width="50" height="150" rx="16" fill="rgba(244,63,94,0.22)" stroke="#fb7185" strokeWidth="2" />
        <path d="M165 215 L285 202 L285 110" fill="none" stroke="#f43f5e" strokeWidth="3" />
        <path d="M285 202 L285 315" fill="none" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S01-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Synovial / articular cross-section specimen */}
        <path d="M180 42 H420 V142 C420 175,180 175,180 142 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M180 370 H420 V268 C420 235,180 235,180 268 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M182 142 C182 172,418 172,418 142" fill="none" stroke="#38bdf8" strokeWidth="7" />
        <path d="M182 268 C182 238,418 238,418 268" fill="none" stroke="#38bdf8" strokeWidth="7" />
        <path d="M155 118 V292 M445 118 V292" stroke="#f59e0b" strokeWidth="5" />
        <ellipse cx="300" cy="205" rx="95" ry="26" fill="rgba(45,212,191,0.18)" stroke="#2dd4bf" strokeWidth="2" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S01-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Muscle-fascia-skin cross-section */}
        <circle cx="300" cy="206" r="154" fill="rgba(245,158,11,0.08)" stroke="#fbbf24" strokeWidth="3" />
        <circle cx="300" cy="206" r="132" fill="rgba(45,212,191,0.1)" stroke="#2dd4bf" strokeWidth="4" />
        <line x1="300" y1="74" x2="300" y2="338" stroke="#2dd4bf" strokeWidth="3.5" />
        <line x1="168" y1="206" x2="432" y2="206" stroke="#2dd4bf" strokeWidth="3.5" />
        <circle cx="290" cy="212" r="34" fill="rgba(226,232,240,0.22)" stroke="#e2e8f0" strokeWidth="2.5" />
        <circle cx="222" cy="145" r="30" fill="rgba(244,63,94,0.22)" stroke="#fb7185" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S01-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Neurovascular & autonomic pathway plate */}
        <ellipse cx="185" cy="206" rx="75" ry="125" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M260 135 C340 135,340 120,445 120" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M260 206 H445" fill="none" stroke="#facc15" strokeWidth="4" />
        <path d="M260 278 C340 278,340 292,445 292" fill="none" stroke="#38bdf8" strokeWidth="4" />
        <circle cx="335" cy="206" r="24" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2.5" />
        <rect x="435" y="88" width="110" height="236" rx="16" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Pectoral & shoulder girdle osteology/joint plate */}
        <path d="M120 92 Q215 62 305 102 Q365 128 405 108" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        <path d="M250 135 L420 135 L335 315 Z" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="430" cy="185" r="46" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="3" />
        <path d="M402 225 V368 H458 V225" fill="rgba(226,232,240,0.12)" stroke="#cbd5e1" strokeWidth="2.5" />
        <path d="M250 175 L395 160 L385 210 L220 260 Z" fill="rgba(244,63,94,0.16)" stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" />
        <ellipse cx="165" cy="245" rx="68" ry="74" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Axillary vessels, brachial plexus cords & nodal chains */}
        <path d="M85 110 C185 115, 290 145, 495 190" fill="none" stroke="#f43f5e" strokeWidth="14" strokeOpacity="0.55" />
        <path d="M85 145 C185 152, 290 182, 495 228" fill="none" stroke="#38bdf8" strokeWidth="14" strokeOpacity="0.45" />
        <path d="M95 85 L220 120 L345 145 L470 155" fill="none" stroke="#facc15" strokeWidth="4" />
        <path d="M95 165 L220 180 L345 188 L475 210" fill="none" stroke="#facc15" strokeWidth="4" />
        <path d="M220 120 L345 188 M220 180 L345 145" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="5 4" />
        <rect x="248" y="95" width="76" height="145" rx="12" fill="rgba(45,212,191,0.18)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="170" cy="285" r="22" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="290" cy="295" r="22" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="415" cy="285" r="22" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Humerus, arm compartments & cubital fossa */}
        <path d="M262 56 C262 24,338 24,338 56 C338 82,322 95,322 120 V268 C322 292,356 300,356 324 C356 346,244 346,244 324 C244 300,278 292,278 268 V120 C278 95,262 82,262 56 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M265 135 Q300 175 335 215" fill="none" stroke="#facc15" strokeWidth="4" strokeDasharray="6 4" />
        <path d="M312 85 L312 295 L268 365 M312 295 L350 365" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M225 278 L375 278 L300 375 Z" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M230 330 L368 295" fill="none" stroke="#38bdf8" strokeWidth="5" strokeOpacity="0.8" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Radius, Ulna, Interosseous membrane & forearm vessels */}
        <path d="M208 82 C192 82,192 110,208 118 L215 292 C202 318,195 344,230 344 C252 344,250 315,242 292 L232 118 C242 108,236 82,208 82 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M372 56 C394 56,396 95,380 112 L378 308 C388 326,386 346,362 346 C346 346,348 324,354 308 L352 112 C340 96,346 56,372 56 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M240 135 L354 155 M240 185 L354 205 M240 235 L354 255 M240 285 L354 305" stroke="#2dd4bf" strokeWidth="2.5" strokeDasharray="5 4" />
        <path d="M185 110 Q175 215 190 330" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M398 110 Q412 215 402 330" fill="none" stroke="#fb7185" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Carpal tunnel, palmar arches & intrinsic hand */}
        <rect x="200" y="275" width="200" height="72" rx="18" fill="rgba(226,232,240,0.12)" stroke="#cbd5e1" strokeWidth="2.5" />
        <path d="M210 268 Q300 242 390 268" fill="none" stroke="#2dd4bf" strokeWidth="8" />
        <ellipse cx="300" cy="285" rx="28" ry="12" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2.5" />
        <ellipse cx="205" cy="215" rx="46" ry="56" fill="rgba(244,63,94,0.14)" stroke="#fb7185" strokeWidth="2" />
        <ellipse cx="395" cy="222" rx="34" ry="50" fill="rgba(167,139,250,0.16)" stroke="#a78bfa" strokeWidth="2" />
        <path d="M215 195 Q300 135 385 195" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M245 140 V54 M282 128 V42 M322 132 V48 M362 146 V68 M185 215 L125 148" fill="none" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (ch === 'ANAT-S02-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Applied upper-limb nerve lesions, fracture zones & surface map */}
        <path d="M120 90 L220 120 L340 195 L455 280" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeOpacity="0.22" strokeLinecap="round" />
        <path d="M135 72 L255 135 L350 200 L448 270" fill="none" stroke="#facc15" strokeWidth="3.5" />
        <path d="M135 110 L235 160 L340 232 L465 292" fill="none" stroke="#38bdf8" strokeWidth="3.5" />
        <path d="M135 140 L215 200 L330 262 L440 315" fill="none" stroke="#2dd4bf" strokeWidth="3.5" />
        <circle cx="195" cy="105" r="22" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="290" cy="165" r="22" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="355" cy="212" r="22" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="448" cy="282" r="26" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Pelvis, acetabulum, femoral head/neck, piriformis & sciatic nerve */}
        <path d="M120 75 Q225 45 310 115 Q340 165 290 225 L195 275 Q135 205 120 75 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <circle cx="290" cy="185" r="42" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="3" />
        <path d="M320 212 L385 250 L412 375 H365 L350 265 L302 225" fill="rgba(226,232,240,0.12)" stroke="#cbd5e1" strokeWidth="2.5" />
        <path d="M175 135 L365 188" fill="none" stroke="#2dd4bf" strokeWidth="10" strokeOpacity="0.65" />
        <path d="M235 162 Q245 235 255 365" fill="none" stroke="#facc15" strokeWidth="6" />
        <circle cx="215" cy="128" r="14" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Femoral triangle (inguinal ligament, sartorius, adductor longus) & Hunter adductor canal */}
        <path d="M110 85 L445 65" fill="none" stroke="#e2e8f0" strokeWidth="8" strokeLinecap="round" />
        <path d="M115 88 L265 345" fill="none" stroke="#2dd4bf" strokeWidth="10" strokeOpacity="0.7" />
        <path d="M405 110 L265 345" fill="none" stroke="#fb7185" strokeWidth="10" strokeOpacity="0.6" />
        <polygon points="120,88 395,72 265,310" fill="rgba(45,212,191,0.1)" stroke="#2dd4bf" strokeWidth="2" strokeDasharray="5 4" />
        {/* NAVEL lateral to medial: Nerve (yellow), Artery (red), Vein (blue), Lymphatic ring */}
        <path d="M205 78 L195 225" fill="none" stroke="#facc15" strokeWidth="5" />
        <path d="M250 75 L258 355" fill="none" stroke="#f43f5e" strokeWidth="9" />
        <path d="M292 73 L285 355" fill="none" stroke="#38bdf8" strokeWidth="9" />
        <ellipse cx="332" cy="95" rx="18" ry="12" fill="rgba(167,139,250,0.25)" stroke="#a78bfa" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Knee joint, menisci, ACL/PCL cruciate X, collaterals & diamond popliteal fossa */}
        <path d="M180 55 H320 V155 C320 185, 180 185, 180 155 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M180 225 C180 198, 320 198, 320 225 V365 H180 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <ellipse cx="218" cy="195" rx="34" ry="10" fill="rgba(45,212,191,0.22)" stroke="#2dd4bf" strokeWidth="2.5" />
        <ellipse cx="282" cy="195" rx="34" ry="10" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M235 210 L272 168 M270 210 L232 168" fill="none" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
        {/* Popliteal diamond schematic on right */}
        <polygon points="465,75 535,195 465,335 395,195" fill="rgba(250,204,21,0.1)" stroke="#facc15" strokeWidth="2.5" />
        <path d="M465 80 V330" fill="none" stroke="#f43f5e" strokeWidth="6" />
        <path d="M478 85 V325" fill="none" stroke="#38bdf8" strokeWidth="6" />
        <path d="M450 85 V325 M482 145 L525 235" fill="none" stroke="#facc15" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Leg cross-section / tibia-fibula compartments & common fibular neck wrap */}
        <ellipse cx="300" cy="206" rx="165" ry="145" fill="rgba(15,23,42,0.55)" stroke="#64748b" strokeWidth="3" />
        <circle cx="255" cy="185" r="44" fill="rgba(226,232,240,0.2)" stroke="#e2e8f0" strokeWidth="3" />
        <circle cx="385" cy="212" r="22" fill="rgba(226,232,240,0.2)" stroke="#e2e8f0" strokeWidth="2.5" />
        {/* Interosseous membrane + anterior/posterior intermuscular septa */}
        <path d="M298 192 L363 210 M398 228 L455 268 M392 192 L442 128 M212 192 L138 225" stroke="#2dd4bf" strokeWidth="3" strokeDasharray="5 4" />
        <circle cx="315" cy="128" r="14" fill="rgba(244,63,94,0.28)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="422" cy="175" r="13" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2.5" />
        <circle cx="315" cy="275" r="15" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Ankle mortise, medial/lateral arches & plantar layers */}
        <path d="M105 285 Q245 205 345 255 Q425 295 495 290" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        <ellipse cx="220" cy="185" rx="52" ry="38" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M150 295 H485" fill="none" stroke="#2dd4bf" strokeWidth="7" />
        <path d="M168 258 L272 238 L372 268" fill="none" stroke="#f59e0b" strokeWidth="4" strokeDasharray="6 4" />
        <path d="M195 190 Q218 255 315 268 L455 278" fill="none" stroke="#facc15" strokeWidth="4" />
        <path d="M180 180 Q215 265 320 276 L460 284" fill="none" stroke="#f43f5e" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S03-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Applied lower limb nerve lesions, vascular pulse map & compartment syndrome */}
        <path d="M145 70 L215 165 L315 215 L445 315" fill="none" stroke="#e2e8f0" strokeWidth="14" strokeOpacity="0.22" strokeLinecap="round" />
        <path d="M135 88 L225 148 L335 200 L445 278" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M165 65 L230 175 L315 245 L455 330" fill="none" stroke="#facc15" strokeWidth="4" />
        <circle cx="195" cy="118" r="22" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="295" cy="198" r="22" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle cx="372" cy="245" r="24" fill="rgba(45,212,191,0.22)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="448" cy="308" r="20" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S04-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Sternum, Angle of Louis (T4/T5), ribs, intercostal VAN groove & diaphragm apertures */}
        <rect x="275" y="48" width="50" height="225" rx="10" fill="rgba(226,232,240,0.16)" stroke="#e2e8f0" strokeWidth="2.5" />
        <line x1="260" y1="112" x2="340" y2="112" stroke="#facc15" strokeWidth="4" />
        <path d="M120 90 Q200 108 275 112 M480 90 Q400 108 325 112" fill="none" stroke="#cbd5e1" strokeWidth="8" />
        <path d="M105 165 Q195 182 275 178 M495 165 Q405 182 325 178" fill="none" stroke="#cbd5e1" strokeWidth="8" />
        <path d="M115 128 H270 M115 138 H270 M115 148 H270" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M115 138 H270" fill="none" stroke="#f43f5e" strokeWidth="2.5" />
        <path d="M115 148 H270" fill="none" stroke="#facc15" strokeWidth="2.5" />
        {/* Diaphragm domes + T8/T10/T12 caval/esophageal/aortic openings */}
        <path d="M105 320 Q200 250 300 288 Q400 256 495 320" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeWidth="4" />
        <circle cx="258" cy="272" r="14" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="300" cy="302" r="14" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" strokeWidth="2" />
        <circle cx="315" cy="342" r="15" fill="rgba(244,63,94,0.28)" stroke="#f43f5e" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S04-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Right (3 lobes) & Left (2 lobes + lingula) lungs, oblique/horizontal fissures, carina & pleural recesses */}
        <path d="M235 65 C155 72, 105 165, 105 295 Q185 328 245 312 L245 95 Z" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M365 65 C445 72, 495 165, 495 295 Q415 328 355 312 L355 95 Z" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth="2.5" />
        {/* Right Horizontal (4th rib) + Oblique fissures; Left Oblique fissure */}
        <path d="M128 195 H245 M108 265 L245 145" fill="none" stroke="#facc15" strokeWidth="3" strokeDasharray="6 4" />
        <path d="M492 265 L355 145" fill="none" stroke="#facc15" strokeWidth="3" strokeDasharray="6 4" />
        {/* Trachea + wider vertical Right main bronchus + Costodiaphragmatic recesses */}
        <path d="M300 42 V135 M300 135 L235 190 M300 135 L372 205" fill="none" stroke="#e2e8f0" strokeWidth="8" strokeLinecap="round" />
        <path d="M105 295 L105 342 L245 342 M495 295 L495 342 L355 342" fill="none" stroke="#fb7185" strokeWidth="3" strokeDasharray="4 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S04-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Sagittal/frontal mediastinum, arch of aorta, SVC, azygos, esophagus & thoracic duct */}
        <line x1="85" y1="145" x2="515" y2="145" stroke="#facc15" strokeWidth="3" strokeDasharray="6 5" />
        <path d="M265 205 C265 95, 365 95, 365 185 V355" fill="none" stroke="#f43f5e" strokeWidth="14" strokeOpacity="0.6" />
        <path d="M205 62 V215" fill="none" stroke="#38bdf8" strokeWidth="14" strokeOpacity="0.55" />
        <path d="M305 65 V355" fill="none" stroke="#2dd4bf" strokeWidth="10" strokeOpacity="0.55" />
        <path d="M322 345 V165 L258 95" fill="none" stroke="#a78bfa" strokeWidth="4" />
        <path d="M218 65 L195 265 M335 65 L312 295" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="4 3" />
      </svg>
    );
  }

  if (ch === 'ANAT-S04-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Heart outline, 4 valves, RCA/LAD/LCX coronary tree & SA/AV conduction nodes */}
        <path d="M240 120 C175 135, 165 235, 215 295 C265 348, 395 362, 412 315 C425 270, 395 155, 315 125 Z" fill="rgba(244,63,94,0.12)" stroke="#f43f5e" strokeWidth="3" />
        {/* Transverse & Oblique pericardial sinus zone behind great vessels */}
        <circle cx="295" cy="148" r="24" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="332" cy="175" r="22" fill="rgba(45,212,191,0.18)" stroke="#2dd4bf" strokeWidth="2.5" />
        {/* Coronary arterial tree + SA/AV nodes */}
        <path d="M295 162 C255 180, 225 240, 245 305" fill="none" stroke="#f43f5e" strokeWidth="4.5" />
        <path d="M312 162 L392 318 M312 162 Q378 195 395 255" fill="none" stroke="#fb7185" strokeWidth="4.5" />
        <circle cx="235" cy="155" r="10" fill="#facc15" stroke="#fde047" strokeWidth="2" />
        <circle cx="288" cy="212" r="10" fill="#f59e0b" stroke="#fde047" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S04-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* PA Chest radiograph silhouette (SVC, RA, Aortic knob, PA, LV) + Axial CT window */}
        <rect x="85" y="45" width="430" height="322" rx="18" fill="rgba(15,23,42,0.75)" stroke="#64748b" strokeWidth="3" />
        <path d="M245 85 V165 C205 185, 200 265, 232 295 H375 C395 255, 382 185, 338 158 C345 128, 332 98, 305 95" fill="rgba(226,232,240,0.18)" stroke="#e2e8f0" strokeWidth="3" />
        <circle cx="322" cy="108" r="16" fill="rgba(244,63,94,0.28)" stroke="#f43f5e" strokeWidth="2.5" />
        <path d="M125 322 Q205 288 265 318 M335 322 Q405 292 475 326" fill="none" stroke="#2dd4bf" strokeWidth="3" />
        <line x1="200" y1="335" x2="395" y2="335" stroke="#facc15" strokeWidth="2.5" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Abdominal wall layers, rectus sheath above/below arcuate line & inguinal canal / Hesselbach triangle */}
        <rect x="215" y="45" width="75" height="250" rx="8" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="310" y="45" width="75" height="250" rx="8" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" />
        <line x1="300" y1="40" x2="300" y2="335" stroke="#e2e8f0" strokeWidth="4" />
        <path d="M205 205 Q300 185 395 205" fill="none" stroke="#facc15" strokeWidth="4" strokeDasharray="6 4" />
        <circle cx="300" cy="170" r="14" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" strokeWidth="2.5" />
        {/* Inguinal ligament + Inferior epigastric + Hesselbach triangle */}
        <path d="M125 275 L295 342" fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
        <path d="M240 342 L265 215" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <polygon points="242,332 292,340 264,252" fill="rgba(244,63,94,0.16)" stroke="#fb7185" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Peritoneum sagittal/coronal sacs: Greater sac, Lesser sac, Epiploic foramen, Gutters & Retroperitoneum */}
        <ellipse cx="300" cy="206" rx="195" ry="150" fill="rgba(15,23,42,0.55)" stroke="#64748b" strokeWidth="3" />
        <path d="M165 115 Q295 75 435 120 Q465 205 425 290 Q300 325 175 290 Z" fill="rgba(45,212,191,0.1)" stroke="#2dd4bf" strokeWidth="2.5" />
        <ellipse cx="285" cy="155" rx="68" ry="38" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="215" cy="155" r="14" fill="rgba(250,204,21,0.3)" stroke="#facc15" strokeWidth="2.5" />
        {/* Morison pouch / Paracolic gutters / Pelvic Douglas */}
        <path d="M150 135 V285 M450 135 V285" fill="none" stroke="#a78bfa" strokeWidth="6" strokeOpacity="0.6" strokeDasharray="6 4" />
        <path d="M220 315 Q300 348 380 315" fill="none" stroke="#fb7185" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* GI tract: Stomach -> C-duodenum -> Colon frame + Appendix + Celiac/SMA/IMA vascular arcades */}
        <path d="M325 68 C255 75, 235 145, 295 162 C335 172, 342 125, 305 112" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeWidth="3.5" />
        {/* Colon frame + appendix */}
        <path d="M155 315 V135 Q160 110 300 125 Q440 135 445 165 V310 Q385 335 305 350" fill="none" stroke="#2dd4bf" strokeWidth="14" strokeOpacity="0.45" strokeLinecap="round" />
        <path d="M155 322 Q132 342 145 362" fill="none" stroke="#facc15" strokeWidth="5" strokeLinecap="round" />
        {/* Celiac / SMA / IMA trunks down midline */}
        <circle cx="300" cy="142" r="10" fill="#f43f5e" />
        <circle cx="300" cy="198" r="10" fill="#fb7185" />
        <circle cx="300" cy="265" r="10" fill="#f59e0b" />
        <line x1="300" y1="85" x2="300" y2="335" stroke="#f43f5e" strokeWidth="4" strokeOpacity="0.65" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Liver Cantlie lobes + Gallbladder/Calot triad + Pancreas + Spleen */}
        <path d="M105 95 L295 82 L275 188 L112 205 Z" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeWidth="2.5" />
        <line x1="215" y1="85" x2="215" y2="195" stroke="#facc15" strokeWidth="3" strokeDasharray="5 4" />
        {/* Biliary tree + Gallbladder */}
        <ellipse cx="185" cy="212" rx="20" ry="12" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M215 165 L235 235 L268 272 M205 212 L232 212" fill="none" stroke="#2dd4bf" strokeWidth="4" />
        {/* Pancreas & Spleen on right of viewer */}
        <path d="M255 245 Q340 220 435 192 L442 225 Q350 255 260 288 Z" fill="rgba(245,158,11,0.18)" stroke="#f59e0b" strokeWidth="2.5" />
        <ellipse cx="475" cy="175" rx="34" ry="48" fill="rgba(167,139,250,0.2)" stroke="#a78bfa" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Posterior abdominal wall: Right lower / Left higher kidneys, Ureters, Aorta, IVC & Psoas/Lumbar plexus */}
        <ellipse cx="195" cy="175" rx="36" ry="54" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" strokeWidth="2.5" />
        <ellipse cx="405" cy="152" rx="36" ry="54" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" strokeWidth="2.5" />
        <line x1="275" y1="68" x2="275" y2="310" stroke="#38bdf8" strokeWidth="14" strokeOpacity="0.65" />
        <line x1="315" y1="68" x2="315" y2="295" stroke="#f43f5e" strokeWidth="14" strokeOpacity="0.7" />
        <path d="M225 185 L220 355 M375 162 L380 355" fill="none" stroke="#facc15" strokeWidth="3.5" />
        <path d="M315 162 L405 162 M275 168 L195 168" fill="none" stroke="#cbd5e1" strokeWidth="4" />
        <path d="M405 180 L435 315 M195 180 L165 315" fill="none" stroke="#2dd4bf" strokeWidth="3" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S05-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Portosystemic hubs, McBurney & Nine-region quadrants + Surgical incisions */}
        <rect x="135" y="65" width="330" height="285" rx="22" fill="rgba(15,23,42,0.55)" stroke="#64748b" strokeWidth="2.5" />
        <line x1="245" y1="65" x2="245" y2="350" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />
        <line x1="355" y1="65" x2="355" y2="350" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />
        <line x1="135" y1="160" x2="465" y2="160" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />
        <line x1="135" y1="255" x2="465" y2="255" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="300" cy="105" r="20" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="300" cy="205" r="22" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="205" cy="292" r="20" fill="rgba(250,204,21,0.25)" stroke="#facc15" strokeWidth="2.5" />
        <circle cx="300" cy="322" r="20" fill="rgba(167,139,250,0.25)" stroke="#a78bfa" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Pelvis ring, conjugate diameters, SI/sacrospinous ligaments & levator ani funnel */}
        <path d="M125 95 C140 50, 240 65, 300 98 C360 65, 460 50, 475 95 C495 165, 455 245, 395 292 L345 322 H255 L205 292 C145 245, 105 165, 125 95 Z" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="2.5" />
        <ellipse cx="300" cy="188" rx="108" ry="72" fill="rgba(56,189,248,0.1)" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="6 4" />
        {/* Levator ani pelvic diaphragm funnel + sacrospinous/sacrotuberous ties */}
        <path d="M170 210 L265 320 M430 210 L335 320" fill="none" stroke="#2dd4bf" strokeWidth="8" strokeOpacity="0.6" strokeLinecap="round" />
        <path d="M300 116 L300 322" fill="none" stroke="#f43f5e" strokeWidth="3" strokeDasharray="5 4" />
        <circle cx="202" cy="235" r="14" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2" />
        <circle cx="398" cy="235" r="14" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Internal iliac anterior/posterior divisions, Batson venous plexus & S1-S4 sacral plexus */}
        <path d="M260 65 L300 120 L215 245 M300 120 L385 245" fill="none" stroke="#f43f5e" strokeWidth="8" strokeLinecap="round" />
        <path d="M215 175 L155 245 M215 210 L175 315 M385 185 L445 255" fill="none" stroke="#fb7185" strokeWidth="4.5" />
        <ellipse cx="300" cy="240" rx="68" ry="52" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="5 4" />
        <path d="M345 95 Q385 165 395 295 M360 135 Q410 195 435 280 M355 185 Q400 225 415 315" fill="none" stroke="#facc15" strokeWidth="4" />
        <circle cx="245" cy="195" r="18" fill="rgba(167,139,250,0.25)" stroke="#a78bfa" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Sagittal bladder, trigone/ureter, prostate/urethra segments & rectum/anal sphincters */}
        <path d="M165 190 Q245 145 285 235 Q255 295 165 270 Z" fill="rgba(45,212,191,0.16)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M180 75 L235 225 M235 235 L235 355" fill="none" stroke="#facc15" strokeWidth="5" />
        <path d="M345 75 Q375 180 355 265 V355" fill="none" stroke="#f43f5e" strokeWidth="14" strokeOpacity="0.45" strokeLinecap="round" />
        <ellipse cx="355" cy="308" rx="48" ry="16" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" strokeWidth="2.5" />
        <line x1="305" y1="322" x2="405" y2="322" stroke="#38bdf8" strokeWidth="3" strokeDasharray="4 3" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Male pelvic organs: Bladder -> Prostate (McNeal zones) -> Seminal vesicle -> Vas deferens -> Testis & Penile compartments */}
        <path d="M195 115 Q295 95 315 175 Q275 215 195 195 Z" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeWidth="2.5" />
        <ellipse cx="265" cy="212" rx="42" ry="28" fill="rgba(45,212,191,0.18)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M312 165 Q375 135 365 188 Z" fill="rgba(250,204,21,0.18)" stroke="#facc15" strokeWidth="2" />
        <path d="M265 195 V315 L145 345" fill="none" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="285" cy="325" rx="34" ry="44" fill="rgba(167,139,250,0.16)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M300 285 Q385 185 335 125" fill="none" stroke="#facc15" strokeWidth="3" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Coronal uterus, tubes, ovaries, cardinal/uterosacral ligaments, uterine artery crossing ureter */}
        <path d="M245 125 Q300 95 355 125 L335 235 H265 Z" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" strokeWidth="2.5" />
        <path d="M250 135 Q165 110 135 168 M350 135 Q435 110 465 168" fill="none" stroke="#2dd4bf" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="165" cy="185" rx="28" ry="18" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2.5" />
        <ellipse cx="435" cy="185" rx="28" ry="18" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2.5" />
        <path d="M265 235 V348 H335 V235" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" />
        {/* Uterine artery over Ureter ('Water under bridge') + Pouch of Douglas */}
        <path d="M185 255 L265 235 M415 255 L335 235" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M215 175 L215 315 M385 175 L385 315" fill="none" stroke="#fde047" strokeWidth="3.5" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S06-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Perineal diamond: UG triangle (anterior) + Anal triangle (posterior), Ischioanal fossae & Alcock canals */}
        <polygon points="300,52 465,198 300,355 135,198" fill="rgba(15,23,42,0.55)" stroke="#cbd5e1" strokeWidth="3" />
        <line x1="135" y1="198" x2="465" y2="198" stroke="#facc15" strokeWidth="4" />
        <circle cx="300" cy="198" r="16" fill="rgba(45,212,191,0.3)" stroke="#2dd4bf" strokeWidth="2.5" />
        <ellipse cx="220" cy="260" rx="44" ry="34" fill="rgba(167,139,250,0.18)" stroke="#a78bfa" strokeWidth="2.5" />
        <ellipse cx="380" cy="260" rx="44" ry="34" fill="rgba(167,139,250,0.18)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M135 198 L215 125 M465 198 L385 125" fill="none" stroke="#f43f5e" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Lateral cranium, Scalp 5-layer dome, Pterion H, Cranial base foramina & Facial Danger Area */}
        <ellipse cx="325" cy="168" rx="165" ry="108" fill="rgba(226,232,240,0.12)" stroke="#e2e8f0" strokeWidth="3" />
        <path d="M180 112 Q325 45 470 112" fill="none" stroke="#2dd4bf" strokeWidth="5" strokeDasharray="7 4" />
        <path d="M225 118 V182 M255 118 V182 M225 150 H255" fill="none" stroke="#facc15" strokeWidth="4" />
        <polygon points="105,215 142,272 178,215" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="235" cy="318" r="18" fill="rgba(56,189,248,0.24)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="325" cy="318" r="18" fill="rgba(167,139,250,0.24)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="415" cy="318" r="18" fill="rgba(250,204,21,0.24)" stroke="#facc15" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Lateral neck triangles divided obliquely by SCM + Carotid sheath + Omohyoid/Digastric + Cervical plexus */}
        <rect x="130" y="65" width="340" height="285" rx="22" fill="rgba(15,23,42,0.55)" stroke="#94a3b8" strokeWidth="2.5" />
        <path d="M175 82 L385 335" fill="none" stroke="#2dd4bf" strokeWidth="18" strokeOpacity="0.45" strokeLinecap="round" />
        <path d="M155 295 L325 225 L435 235" fill="none" stroke="#a78bfa" strokeWidth="6" />
        <path d="M175 90 L305 142 L435 90" fill="none" stroke="#facc15" strokeWidth="5" />
        <path d="M312 105 V330" fill="none" stroke="#f43f5e" strokeWidth="7" />
        <path d="M330 105 V330" fill="none" stroke="#38bdf8" strokeWidth="7" />
        <ellipse cx="215" cy="225" rx="34" ry="22" fill="rgba(250,204,21,0.2)" stroke="#facc15" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Parotid wedge + Stensen duct + CN VII pes anserinus + TMJ condyle & Infratemporal fossa / V3 / Maxillary artery */}
        <path d="M135 125 L245 108 L245 275 L155 288 Z" fill="rgba(45,212,191,0.18)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M245 182 H395" fill="none" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
        <path d="M185 188 L275 135 M185 192 L285 168 M185 196 L285 212 M185 202 L265 258" fill="none" stroke="#facc15" strokeWidth="3.5" />
        <ellipse cx="325" cy="112" rx="38" ry="24" fill="rgba(226,232,240,0.18)" stroke="#e2e8f0" strokeWidth="2.5" />
        <path d="M345 155 L455 185 L435 285 L345 255 Z" fill="rgba(167,139,250,0.16)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M325 255 Q395 225 465 185" fill="none" stroke="#f43f5e" strokeWidth="5" />
        <path d="M378 135 V325" fill="none" stroke="#fde047" strokeWidth="4" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Sagittal oral cavity: Palate arch, Tongue, Submandibular Wharton duct, Palatine Tonsil & Pharyngeal Constrictors / Killian */}
        <path d="M115 152 Q215 125 325 148 L355 192" fill="none" stroke="#f43f5e" strokeWidth="9" strokeLinecap="round" />
        <path d="M125 252 Q225 192 315 265 L275 305 H145 Z" fill="rgba(244,63,94,0.22)" stroke="#fb7185" strokeWidth="2.5" />
        <path d="M165 320 L275 308" fill="none" stroke="#38bdf8" strokeWidth="5" />
        <ellipse cx="332" cy="212" rx="22" ry="26" fill="rgba(250,204,21,0.25)" stroke="#facc15" strokeWidth="2.5" />
        <path d="M380 88 V348 H465 V88" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth="2.5" />
        <line x1="380" y1="175" x2="465" y2="175" stroke="#a78bfa" strokeWidth="3" />
        <line x1="380" y1="265" x2="465" y2="265" stroke="#a78bfa" strokeWidth="3" />
        <circle cx="422" cy="292" r="14" fill="rgba(244,63,94,0.3)" stroke="#f43f5e" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Larynx coronal/sagittal stack: Epiglottis, Hyoid, Thyroid cartilage, Vocal folds/Rima, Cricoid signet & Trachea/Esophagus */}
        <path d="M275 68 Q300 42 325 68 L312 135 H288 Z" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="2.5" />
        <path d="M205 112 H395" fill="none" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
        <rect x="215" y="142" width="170" height="82" rx="14" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M245 192 L300 178 L355 192" fill="none" stroke="#f43f5e" strokeWidth="5" />
        <ellipse cx="300" cy="264" rx="68" ry="22" fill="rgba(45,212,191,0.2)" stroke="#2dd4bf" strokeWidth="3" />
        <path d="M248 298 V372 M352 298 V372" fill="none" stroke="#cbd5e1" strokeWidth="8" />
        <path d="M185 128 Q235 155 255 178 M395 345 Q365 288 345 245" fill="none" stroke="#facc15" strokeWidth="3.5" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Three ENT panels: Nasal septum/sinuses (left), Orbit EOM cone (center), Ear TM/ossicles/cochlea (right) */}
        <rect x="55" y="88" width="145" height="232" rx="16" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth="2.5" />
        <path d="M78 155 Q128 145 155 162 M78 210 Q128 200 160 218 M78 265 Q128 255 162 272" fill="none" stroke="#5eead4" strokeWidth="5" />
        <polygon points="240,108 365,155 365,255 240,302" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="268" cy="205" r="32" fill="rgba(226,232,240,0.18)" stroke="#e2e8f0" strokeWidth="2.5" />
        <line x1="295" y1="205" x2="365" y2="205" stroke="#facc15" strokeWidth="4" />
        <rect x="405" y="92" width="142" height="225" rx="16" fill="rgba(167,139,250,0.14)" stroke="#a78bfa" strokeWidth="2.5" />
        <ellipse cx="445" cy="205" rx="12" ry="44" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" />
        <path d="M455 190 L488 182 L505 208 M512 205 A22 22 0 1 1 495 235" fill="none" stroke="#facc15" strokeWidth="4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C07') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Cranial nerves V, VII, IX/X/XI & XII ganglia & foraminal exit map */}
        <circle cx="195" cy="145" r="28" fill="rgba(250,204,21,0.22)" stroke="#facc15" strokeWidth="3" />
        <path d="M220 132 L345 95 M222 145 L355 148 M218 162 L335 235" fill="none" stroke="#facc15" strokeWidth="4" />
        <path d="M205 225 L345 205 M265 215 L295 275" fill="none" stroke="#2dd4bf" strokeWidth="5" />
        <circle cx="425" cy="185" r="26" fill="rgba(167,139,250,0.24)" stroke="#a78bfa" strokeWidth="3" />
        <path d="M425 212 V338 M442 202 L515 292 M405 198 L335 292" fill="none" stroke="#a78bfa" strokeWidth="4" />
        <path d="M295 318 Q365 305 425 268 L175 335" fill="none" stroke="#38bdf8" strokeWidth="5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S07-C08') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Cervical lymph node levels I-VII overlay (left) + Axial C6/skull-base section (right) */}
        <rect x="62" y="68" width="225" height="275" rx="22" fill="rgba(15,23,42,0.55)" stroke="#64748b" strokeWidth="2.5" />
        <circle cx="148" cy="108" r="18" fill="rgba(45,212,191,0.26)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="205" cy="158" r="20" fill="rgba(56,189,248,0.26)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="205" cy="222" r="20" fill="rgba(56,189,248,0.26)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="205" cy="288" r="20" fill="rgba(250,204,21,0.26)" stroke="#facc15" strokeWidth="2.5" />
        <circle cx="115" cy="235" r="22" fill="rgba(167,139,250,0.26)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="435" cy="206" r="115" fill="rgba(15,23,42,0.7)" stroke="#94a3b8" strokeWidth="3" />
        <circle cx="435" cy="165" r="28" fill="rgba(45,212,191,0.22)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="435" cy="268" r="24" fill="rgba(226,232,240,0.75)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="378" cy="206" r="16" fill="rgba(244,63,94,0.3)" stroke="#f43f5e" strokeWidth="2" />
        <circle cx="492" cy="206" r="16" fill="rgba(244,63,94,0.3)" stroke="#f43f5e" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C01') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Neural tube cross-section (Alar dorsal, Sulcus limitans, Basal ventral) + Meningeal / CSF layers */}
        <ellipse cx="205" cy="206" rx="95" ry="122" fill="rgba(15,23,42,0.55)" stroke="#94a3b8" strokeWidth="3" />
        <path d="M125 145 Q205 182 285 145" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="3" />
        <line x1="115" y1="206" x2="295" y2="206" stroke="#facc15" strokeWidth="3" strokeDasharray="5 4" />
        <path d="M125 268 Q205 228 285 268" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="3" />
        <rect x="355" y="75" width="175" height="262" rx="18" fill="rgba(45,212,191,0.1)" stroke="#2dd4bf" strokeWidth="2.5" />
        <line x1="355" y1="145" x2="530" y2="145" stroke="#a78bfa" strokeWidth="3" />
        <line x1="355" y1="215" x2="530" y2="215" stroke="#38bdf8" strokeWidth="3" strokeDasharray="6 4" />
        <line x1="355" y1="282" x2="530" y2="282" stroke="#f43f5e" strokeWidth="3" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C02') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Spinal cord transverse butterfly H-gray matter + Dorsal columns + Lateral CST/STT + ASA/PSA */}
        <ellipse cx="300" cy="206" rx="185" ry="138" fill="rgba(15,23,42,0.65)" stroke="#cbd5e1" strokeWidth="3" />
        <path d="M225 110 Q255 185 215 288 L265 292 Q285 218 300 206 Q315 218 335 292 L385 288 Q345 185 375 110 L335 106 Q315 178 300 185 Q285 178 265 106 Z" fill="rgba(167,139,250,0.28)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="300" cy="115" r="24" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" strokeWidth="2.5" />
        <ellipse cx="185" cy="205" rx="28" ry="42" fill="rgba(45,212,191,0.22)" stroke="#2dd4bf" strokeWidth="2.5" />
        <circle cx="300" cy="342" r="16" fill="rgba(244,63,94,0.35)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="242" cy="76" r="12" fill="rgba(244,63,94,0.3)" stroke="#f43f5e" strokeWidth="2" />
        <circle cx="358" cy="76" r="12" fill="rgba(244,63,94,0.3)" stroke="#f43f5e" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C03') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Brainstem 3 levels: Midbrain (top-left), Pons (center), Medulla (bottom-right) */}
        <ellipse cx="165" cy="135" rx="88" ry="68" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M105 162 Q165 135 225 162" fill="none" stroke="#facc15" strokeWidth="6" />
        <circle cx="165" cy="108" r="10" fill="#a78bfa" />
        <ellipse cx="315" cy="206" rx="95" ry="72" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeWidth="2.5" />
        <line x1="230" y1="215" x2="400" y2="215" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
        <ellipse cx="445" cy="285" rx="84" ry="64" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="425" cy="318" r="16" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2" />
        <circle cx="465" cy="318" r="16" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C04') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Cerebellar vermis + hemispheres + 4 deep nuclei (Dentate) + 3 peduncles */}
        <ellipse cx="315" cy="206" rx="185" ry="135" fill="rgba(45,212,191,0.14)" stroke="#2dd4bf" strokeWidth="3" />
        <rect x="275" y="75" width="80" height="262" rx="34" fill="rgba(56,189,248,0.2)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M185 175 C165 205, 185 245, 225 235" fill="none" stroke="#facc15" strokeWidth="5" />
        <path d="M445 175 C465 205, 445 245, 405 235" fill="none" stroke="#facc15" strokeWidth="5" />
        <ellipse cx="315" cy="145" rx="58" ry="18" fill="none" stroke="#f43f5e" strokeWidth="3" strokeDasharray="5 4" />
        <path d="M155 125 L235 165 M145 206 H235 M155 288 L235 248" fill="none" stroke="#a78bfa" strokeWidth="5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C05') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Diencephalon & Basal Ganglia: paired Thalami, Hypothalamus, Caudate, Putamen/GP & Internal Capsule */}
        <ellipse cx="248" cy="192" rx="44" ry="54" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <ellipse cx="352" cy="192" rx="44" ry="54" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M262 262 H338 L315 332 H285 Z" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="195" cy="118" r="24" fill="rgba(250,204,21,0.24)" stroke="#facc15" strokeWidth="2.5" />
        <polygon points="105,205 168,155 168,255" fill="rgba(167,139,250,0.24)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M175 112 L202 192 L175 278" fill="none" stroke="#2dd4bf" strokeWidth="7" strokeLinecap="round" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C06') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Cerebral Hemisphere functional lobes (Broca/Wernicke/M1/S1/V1) + Internal Capsule & Limbic ring */}
        <path d="M105 225 C105 85, 445 62, 488 188 C505 268, 425 322, 335 288 C265 265, 225 318, 155 292 Z" fill="rgba(56,189,248,0.12)" stroke="#cbd5e1" strokeWidth="3" />
        <line x1="278" y1="88" x2="255" y2="218" stroke="#f43f5e" strokeWidth="4" />
        <path d="M185 235 L365 198" fill="none" stroke="#2dd4bf" strokeWidth="4" />
        <circle cx="205" cy="185" r="20" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2.5" />
        <circle cx="375" cy="205" r="20" fill="rgba(167,139,250,0.28)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M235 162 C295 135, 365 148, 395 215 C365 258, 285 262, 245 235" fill="none" stroke="#fb7185" strokeWidth="4" strokeDasharray="5 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C07') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Ventricular CSF system (left) + Circle of Willis polygon (right) + Superior Sagittal Sinus */}
        <path d="M95 148 C145 92, 235 95, 242 155 C245 205, 195 215, 195 245 L195 318" fill="none" stroke="#38bdf8" strokeWidth="9" strokeLinecap="round" />
        <circle cx="195" cy="222" r="22" fill="rgba(56,189,248,0.24)" stroke="#38bdf8" strokeWidth="2.5" />
        <polygon points="435,98 492,155 475,248 395,248 378,155" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" strokeWidth="4" />
        <line x1="435" y1="248" x2="435" y2="338" stroke="#f43f5e" strokeWidth="6" />
        <path d="M378 155 L312 135 M492 155 L555 135" fill="none" stroke="#f43f5e" strokeWidth="4" />
        <path d="M125 65 Q300 32 475 65" fill="none" stroke="#2dd4bf" strokeWidth="6" strokeDasharray="7 4" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C08') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Visual Pathway (Eyes -> Optic Chiasm -> Tract -> LGB -> Radiations/Meyer's Loop -> Calcarine Cortex) */}
        <circle cx="115" cy="128" r="28" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <circle cx="115" cy="284" r="28" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M142 135 L235 206 L142 278 M235 206 H335" fill="none" stroke="#facc15" strokeWidth="5" />
        <circle cx="342" cy="206" r="18" fill="rgba(167,139,250,0.3)" stroke="#a78bfa" strokeWidth="2.5" />
        <path d="M358 195 Q425 115 495 178 M358 218 Q425 308 495 235" fill="none" stroke="#2dd4bf" strokeWidth="5" />
        <ellipse cx="505" cy="206" rx="22" ry="48" fill="rgba(244,63,94,0.22)" stroke="#f43f5e" strokeWidth="2.5" />
      </svg>
    );
  }

  if (ch === 'ANAT-S08-C09') {
    return (
      <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
        {/* Herniation & Axial CT: Falx midline (Subfalcine), Uncal transtentorial, Tonsillar foramen magnum & Stroke/EDH */}
        <ellipse cx="300" cy="206" rx="195" ry="152" fill="rgba(15,23,42,0.72)" stroke="#cbd5e1" strokeWidth="3.5" />
        <line x1="300" y1="54" x2="300" y2="358" stroke="#64748b" strokeWidth="3" strokeDasharray="6 4" />
        <path d="M145 105 Q205 145 165 235 Q125 185 145 105 Z" fill="rgba(244,63,94,0.35)" stroke="#f43f5e" strokeWidth="2.5" />
        <circle cx="292" cy="128" r="18" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="2.5" />
        <circle cx="268" cy="222" r="20" fill="rgba(167,139,250,0.28)" stroke="#a78bfa" strokeWidth="2.5" />
        <circle cx="300" cy="318" r="20" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" strokeWidth="2.5" />
        <ellipse cx="378" cy="195" rx="34" ry="52" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="2.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 600 412" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
      {/* Axial CT / Radiological vertebral plate */}
      <ellipse cx="300" cy="206" rx="200" ry="145" fill="rgba(15,23,42,0.75)" stroke="#64748b" strokeWidth="3" />
      <circle cx="215" cy="200" r="62" fill="rgba(148,163,184,0.24)" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="385" cy="200" r="50" fill="rgba(100,116,139,0.24)" stroke="#94a3b8" strokeWidth="2" />
      <circle cx="300" cy="296" r="28" fill="rgba(248,250,252,0.85)" stroke="#38bdf8" strokeWidth="3" />
      <line x1="300" y1="62" x2="300" y2="350" stroke="rgba(45,212,191,0.35)" strokeWidth="2" strokeDasharray="5 5" />
    </svg>
  );
}
