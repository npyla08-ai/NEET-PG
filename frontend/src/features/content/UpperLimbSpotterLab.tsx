import React, { useState, useRef, useEffect, useCallback } from 'react';
import { assetUrl } from '../../lib/assets';
import {
  upperLimbSpotters,
  UPPER_LIMB_ATLAS_WIDTH,
  UPPER_LIMB_ATLAS_HEIGHT,
  UPPER_LIMB_ATLAS_ANCHOR_X,
  UPPER_LIMB_ATLAS_ANCHOR_Y,
} from '../learning/upperLimbSpotterData';

export const UpperLimbSpotterLab: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set(['A']));
  const [isAnswerRevealed, setIsAnswerRevealed] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [viewerDimensions, setViewerDimensions] = useState<{ width: number; height: number }>({
    width: 500,
    height: 540,
  });

  const current = upperLimbSpotters[selectedIndex] ?? upperLimbSpotters[0];

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;

    const updateSize = () => {
      if (viewerRef.current) {
        setViewerDimensions({
          width: viewerRef.current.clientWidth,
          height: viewerRef.current.clientHeight,
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  function selectSpotter(index: number) {
    setSelectedIndex(index);
    setIsAnswerRevealed(false);
    const spot = upperLimbSpotters[index];
    if (spot) {
      setSeenIds((prev) => new Set([...prev, spot.id]));
    }
  }

  const handleZoom = useCallback((delta: number) => {
    setZoom((prev) => Math.max(0.75, Math.min(2.8, prev * delta)));
  }, []);

  function handleResetView() {
    setZoom(1);
  }

  const baseScale = Math.min(
    (viewerDimensions.height * 0.92) / UPPER_LIMB_ATLAS_HEIGHT,
    (viewerDimensions.width * 0.92) / (UPPER_LIMB_ATLAS_WIDTH * 0.35)
  );
  const safeBaseScale = baseScale > 0 ? baseScale : 0.5;
  const currentScale = safeBaseScale * zoom;
  const imgWidth = UPPER_LIMB_ATLAS_WIDTH * currentScale;
  const imgHeight = UPPER_LIMB_ATLAS_HEIGHT * currentScale;
  const imgLeft = viewerDimensions.width / 2 - UPPER_LIMB_ATLAS_ANCHOR_X * currentScale;
  const imgTop = viewerDimensions.height / 2 - UPPER_LIMB_ATLAS_ANCHOR_Y * currentScale;

  return (
    <div className="embedded-spotter-lab">
      {/* Lab Sub-header */}
      <div className="embedded-spotter-header">
        <div>
          <span className="eyebrow">UPPER LIMB · OSPE 3D IMAGE ATLAS</span>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px' }}>Interactive Upper Limb Spotters</h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            Study the 3D anatomical atlas, select any turquoise pin (A–F), and reveal high-yield viva answers.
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
            {seenIds.size} / {upperLimbSpotters.length} Explored
          </span>
          <button
            type="button"
            className="learning-control"
            onClick={handleResetView}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            Fit Image
          </button>
        </div>
      </div>

      {/* 2-Column Interactive OSPE Lab (Blind Active Recall) */}
      <div className="embedded-spotter-grid">
        {/* Interactive 3D Viewer Stage */}
        <section className="embedded-spotter-stage" aria-label="Interactive anatomy viewer">
          <div className="embedded-spotter-stage-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#34d399',
                  boxShadow: '0 0 10px #34d399',
                  display: 'inline-block',
                }}
              />
              <strong style={{ color: '#e0f2fe', letterSpacing: '0.05em', fontSize: '11px' }}>
                ANTERIOR 3D ANATOMY ATLAS
              </strong>
            </div>
            <span style={{ color: '#94a3b8', fontSize: '11px' }}>Click pins A–F to test yourself</span>
          </div>

          <div ref={viewerRef} className="embedded-spotter-viewport">
            <img
              src={assetUrl('medical-assets/upper-limb-atlas-clean.png')}
              alt="Upper Limb Anatomy 3D Atlas showing muscles, bones, nerves, and vessels"
              draggable={false}
              style={{
                position: 'absolute',
                width: `${imgWidth}px`,
                height: `${imgHeight}px`,
                left: `${imgLeft}px`,
                top: `${imgTop}px`,
                maxWidth: 'none',
                userSelect: 'none',
                pointerEvents: 'none',
                transition: 'all 0.15s ease-out',
              }}
            />

            {upperLimbSpotters.map((spot, idx) => {
              const isSelected = selectedIndex === idx;
              const pinLeft = imgLeft + spot.x * currentScale;
              const pinTop = imgTop + spot.y * currentScale;

              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => selectSpotter(idx)}
                  title={`Spotter Pin ${spot.id}`}
                  aria-label={`Interactive spotter pin ${spot.id}`}
                  style={{
                    position: 'absolute',
                    left: `${pinLeft}px`,
                    top: `${pinTop}px`,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.15 : 1})`,
                    width: '20px',
                    height: '20px',
                    padding: 0,
                    lineHeight: 1,
                    borderRadius: '50%',
                    background: isSelected ? '#2dd4bf' : 'rgba(4, 47, 46, 0.9)',
                    border: '1.5px solid #5eead4',
                    color: isSelected ? '#042f2e' : '#ffffff',
                    fontSize: '10px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: isSelected
                      ? '0 0 0 3px rgba(45, 212, 191, 0.45), 0 2px 6px rgba(0, 0, 0, 0.65)'
                      : '0 0 0 1.5px rgba(45, 212, 191, 0.25), 0 1px 4px rgba(0, 0, 0, 0.5)',
                    transition: 'all 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)',
                    zIndex: isSelected ? 15 : 10,
                  }}
                >
                  {spot.id}
                </button>
              );
            })}
          </div>

          <div className="embedded-spotter-stage-bar">
            <span style={{ color: '#94a3b8', fontSize: '11px' }}>Anterior Dissection View</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleZoom(1 / 1.2)}
                className="learning-control"
                style={{
                  width: '30px',
                  height: '30px',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '15px',
                  borderRadius: '6px',
                  background: '#1e293b',
                  color: '#e2e8f0',
                  border: '1px solid #334155',
                }}
                title="Zoom Out"
                aria-label="Zoom out"
              >
                −
              </button>
              <span style={{ minWidth: '40px', textAlign: 'center', fontWeight: 700, color: '#f1f5f9', fontSize: '12px' }}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => handleZoom(1.2)}
                className="learning-control"
                style={{
                  width: '30px',
                  height: '30px',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '15px',
                  borderRadius: '6px',
                  background: '#1e293b',
                  color: '#e2e8f0',
                  border: '1px solid #334155',
                }}
                title="Zoom In"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Spotter Question & Active Recall (Answer hidden until revealed) */}
        <aside className="embedded-spotter-detail" aria-label="Spotter details">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--accent)', letterSpacing: '0.08em' }}>
              SPOTTER PIN {current.id}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 600 }}>
              {selectedIndex + 1} / {upperLimbSpotters.length}
            </span>
          </div>

          {/* Blind Pin Selector Pills (Letters only — no structure names revealed) */}
          <div className="spotter-pin-pills" role="group" aria-label="Select spotter pin">
            {upperLimbSpotters.map((spot, idx) => {
              const isSelected = selectedIndex === idx;
              const isVisited = seenIds.has(spot.id);
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => selectSpotter(idx)}
                  aria-pressed={isSelected}
                  className={`spotter-pin-pill ${isSelected ? 'selected' : ''} ${isVisited ? 'seen' : ''}`}
                  title={`Spotter Pin ${spot.id}`}
                >
                  {spot.id}
                </button>
              );
            })}
          </div>

          {!isAnswerRevealed ? (
            <div style={{ marginBottom: '14px' }}>
              <h3 style={{ fontSize: '20px', margin: '4px 0 4px', color: 'var(--ink)' }}>
                Identify Structure at Pin {current.id}
              </h3>
              <p className="muted" style={{ fontSize: '12px', margin: 0 }}>
                Inspect the 3D atlas pin and answer the viva question before revealing.
              </p>
            </div>
          ) : (
            <div style={{ marginBottom: '14px' }}>
              <h3 style={{ fontSize: '21px', margin: '4px 0 4px', color: 'var(--ink)' }}>{current.name}</h3>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '8px' }}>{current.region}</div>
              <span
                style={{
                  display: 'inline-block',
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: 800,
                }}
              >
                {current.kind}
              </span>
            </div>
          )}

          <div
            style={{
              padding: '14px',
              borderRadius: '10px',
              background: 'var(--surface-soft)',
              border: '1px solid var(--border)',
              marginBottom: '14px',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 800,
                color: 'var(--accent)',
                letterSpacing: '0.06em',
                marginBottom: '6px',
              }}
            >
              PRACTICAL OSPE / VIVA QUESTION
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13.5px', lineHeight: 1.55, color: 'var(--ink)', fontWeight: 550 }}>
              {current.question}
            </p>

            <button
              type="button"
              className="primary-action"
              onClick={() => setIsAnswerRevealed((prev) => !prev)}
              style={{
                fontSize: '12px',
                padding: '9px 12px',
                borderRadius: '6px',
                width: '100%',
                fontWeight: 700,
              }}
            >
              {isAnswerRevealed ? 'Hide Answer' : 'Reveal Identification & Viva Points'}
            </button>

            {isAnswerRevealed && (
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
                <strong>Identification &amp; Answer:</strong>
                <p style={{ margin: '4px 0 0' }}>{current.answer}</p>
              </div>
            )}
          </div>

          {!isAnswerRevealed ? (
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
              💡 <strong>Active Recall Mode:</strong> Name the highlighted structure, its attachments or borders, and its nerve/blood supply before clicking <em>Reveal Identification &amp; Viva Points</em>.
            </div>
          ) : (
            <>
              <div style={{ marginBottom: '14px' }}>
                <h4 style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.08em', margin: '0 0 6px' }}>
                  KEY HIGH-YIELD FACTS
                </h4>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.55, color: 'var(--ink)' }}>
                  {current.facts.map((f, i) => (
                    <li key={i} style={{ marginBottom: '5px' }}>
                      {f}
                    </li>
                  ))}
                </ul>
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
                  ⚠️ NEET-PG EXAM TRAP
                </strong>
                {current.tip}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="learning-control"
              disabled={selectedIndex === 0}
              onClick={() => selectSpotter(selectedIndex - 1)}
              style={{ flex: 1, fontSize: '12px' }}
            >
              ← Previous Pin
            </button>
            <button
              type="button"
              className="learning-control"
              disabled={selectedIndex === upperLimbSpotters.length - 1}
              onClick={() => selectSpotter(selectedIndex + 1)}
              style={{ flex: 1, fontSize: '12px' }}
            >
              Next Pin →
            </button>
          </div>

          {isAnswerRevealed && (
            <div style={{ marginTop: '10px', fontSize: '11px', color: 'var(--muted)', textAlign: 'center' }}>
              Reference:{' '}
              <a href={current.referenceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                {current.referenceTitle}
              </a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
