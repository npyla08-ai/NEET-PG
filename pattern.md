# PG Notebook — Canonical UI, Animation & Visual Spotter Pattern Guide

Use this file as the **single source of truth** across the whole team so every **Interactive Video Lab (Animation)** and **Visual Spotter (OSPE)** matches the exact same design, CSS tokens, layout, controls, zoom behavior, and code structure.

---

## 0. Copy-Paste AI / Teammate Prompt

Give this prompt (along with `pattern.md` and your topic media/HTML source) when building any new Animation Lab or Visual Spotter:

> Read `pattern.md` in the repository root and follow it strictly.
> Build the Interactive Video Lab and/or Visual Spotter Lab for `[TOPIC_NAME / SESSION_ID]` using the exact CSS classes, dark-cinema palette, 16:9 stage layout, initial `1.0×` zoom rule, `14px` counter-scaled `.spotter-pin-dot` markers, `assetUrl()` media paths, and React + JSON architecture defined in `pattern.md`.
> Do not invent custom CSS frameworks, oversized spotter markers, or pre-zoomed initial views. Wire the component cleanly into `frontend/src/features/content/FoundationLessonPage.tsx` and verify with `npm --prefix frontend run typecheck` and `npm --prefix frontend run build`.

---

## 1. Non-Negotiable Team Rules

1. **Always open at normal `1.0×` zoom (`scale = 1`):**
   - Both Interactive Video Labs and Visual Spotters MUST initialize `scale` to `1` with `transformOrigin: '50% 50%'`.
   - Switching lessons/stations/groups MUST reset `scale` back to `1`.
   - Students zoom in manually via the `Manual zoom` slider (`1.0×`–`2.0×`), `Focus: On/Off` toggle (`1.3×`), or `+` / `−` buttons (`0.8×`–`2.6×`).
2. **Labels hide when zoomed above `1.0×` on video labs:**
   - When `scale > 1.01`, SVG callout overlays are hidden (`effectiveLabelsOn = labelsOn && scale <= 1.01`) so tracked callouts never misalign with scaled footage.
3. **Spotter markers MUST stay compact pinpoints (`14px × 14px`):**
   - Use `.spotter-pin-dot` with `transform: translate(-50%, -50%) scale(calc(1 / var(--spotter-scale, 1)))` and `::before { inset: -6px }` (expanding to `inset: -10px` on mobile) so pins stay small, crisp, and centered on the exact `%` coordinates without covering anatomy even when zoomed.
4. **Never hardcode `/media/...` paths:**
   - Always resolve static assets via `assetUrl('media/<folder>/<file>')` from `src/lib/assets` so the app works on both `/` (local dev) and `/NEET-PG/` (custom domain / subpath deploy).
5. **Dark cinema stage + theme-aware outer cards:**
   - Outer wrappers use CSS tokens (`--surface`, `--surface-soft`, `--border`, `--accent`, `--ink`, `--muted`) so **Light**, **Study**, and **Dark** themes all work automatically.
   - Inside media players and spotter canvases, always use the dark medical theater palette (`#080b10` / `#090f16` / `#0d1318` stage, `#132235` side drawer, `#54cbb5` / `#5eead4` teal accents).
6. **Accessible by default:**
   - `role="tablist"` / `role="tab"` + `aria-selected`, `aria-pressed` on toggle controls, `aria-live="polite"` on active explanation / feedback / answer boxes, `min-height: 44px` touch targets on `< 750px`, and respect `prefers-reduced-motion: reduce`.

---

## 2. File & Media Structure per Topic

Place media and source files in these exact locations:

```text
frontend/
├── public/media/<topic_slug>/
│   ├── 01_<clip>.mp4
│   ├── ...
│   ├── spotter_01_<station>.webp
│   └── ...
└── src/features/content/
    ├── <TopicName>InteractiveLab.tsx      # Real-video interactive animation lab
    ├── <topicName>Anchors.json            # Optional frame-by-frame callout dots { fps, dots }
    ├── <TopicName>SpotterLab.tsx          # OSPE pinpoint spotter lab
    ├── <topicName>Spotters.json           # Station + pin targets JSON
    └── FoundationLessonPage.tsx           # Mounts InteractiveLab in session + SpotterLab in spotters tab
```

> **Note:** If a teammate built a standalone HTML prototype first (like `PG_Notebook_Visual_Spotter_Lab_Standalone.html` or `Special_Compound_Spotter_Standalone.html`), convert it into:
> 1. Extracted media files in `frontend/public/media/<topic_slug>/` (avoid base64 blobs inside TSX bundles when avoidable, or extract `.mp4`/`.webp` assets cleanly),
> 2. A typed JSON file (`*Spotters.json` / `*Anchors.json`), and
> 3. A React component using the canonical CSS classes below instead of shipping an unstyled duplicate UI.

---

## 3. Canonical CSS (`frontend/src/styles.css`)

All styles below already exist in `frontend/src/styles.css`. **Reuse these exact class names** instead of writing new inline themes or duplicate stylesheets. For standalone HTML prototypes, embed this exact block in `<style>` so standalone previews match the React app pixel-for-pixel.

```css
/* === 1. Theme Tokens (Light / Study / Dark) === */
:root {
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color-scheme: light;
  --page: #f4f7f9;
  --surface: #fff;
  --surface-soft: #eaf2f5;
  --heading: #0f2338;
  --ink: #203349;
  --muted: #526877;
  --link: #0a6369;
  --border: #dae7ed;
  --accent: #0c7278;
  --accent-soft: #e1f3f3;
  --on-accent: #ffffff;
  --navy: #10283d;
  --header-ink: #ffffff;
  --notice: #e6f4f4;
}
:root[data-theme=study] {
  color-scheme: light;
  --page: #f5efe3;
  --surface: #fbf7ee;
  --surface-soft: #ebe3d3;
  --heading: #231c14;
  --ink: #342b20;
  --muted: #685b49;
  --link: #185c57;
  --border: #dcd1be;
  --accent: #1d6b66;
  --accent-soft: #e2eee9;
  --on-accent: #fbf7ee;
  --navy: #2a241d;
  --header-ink: #f7efe2;
  --notice: #efe7d6;
}
:root[data-theme=dark] {
  color-scheme: dark;
  --page: #0c1722;
  --surface: #172a39;
  --surface-soft: #213747;
  --heading: #f2f8fb;
  --ink: #dde9f0;
  --muted: #9eb7c5;
  --link: #7bd3d2;
  --border: #375263;
  --accent: #7bd3d2;
  --accent-soft: #254952;
  --on-accent: #082024;
  --navy: #09131d;
  --header-ink: #f0f6fa;
  --notice: #21404b;
}

/* === 2. Visual Spotter Lab (OSPE Pinpoint Pattern) === */
.embedded-spotter-lab { display:flex; flex-direction:column; border:1px solid var(--border); border-radius:12px; overflow:hidden; background:var(--surface); }
.embedded-spotter-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:16px 20px; border-bottom:1px solid var(--border); background:var(--surface); }
.embedded-spotter-grid { display:grid; grid-template-columns:minmax(360px,1fr) 390px; min-height:580px; }
.embedded-spotter-stage { display:flex; flex-direction:column; background:#0d1318; min-width:0; min-height:560px; position:relative; overflow:hidden; }
.embedded-spotter-stage-bar { padding:10px 14px; background:rgba(13,23,30,0.92); border-bottom:1px solid rgba(255,255,255,0.08); display:flex; align-items:center; justify-content:space-between; gap:8px; z-index:5; }
.embedded-spotter-stage .embedded-spotter-stage-bar:last-child { border-bottom:0; border-top:1px solid rgba(255,255,255,0.08); }
.embedded-spotter-detail { background:var(--surface); border-left:1px solid var(--border); padding:20px; display:flex; flex-direction:column; overflow-y:auto; }

.u01-topic-bar { display:flex; flex-wrap:wrap; gap:8px; padding:12px 20px; border-bottom:1px solid var(--border); background:var(--surface-soft); }
.u01-atlas-spotter-lab .embedded-spotter-lab { border:0; border-radius:0; }
.u01-topic-bar .learning-control { font-size:12.5px; padding:7px 12px; font-weight:700; }
.u01-atlas-viewport { position:relative; width:100%; aspect-ratio:16/9; overflow:hidden; background:#090f16; margin:auto 0; }
.u01-atlas-canvas { position:relative; width:100%; height:100%; transition:transform .4s ease; will-change:transform; }
.u01-atlas-canvas img { position:absolute; inset:0; width:100%; height:100%; display:block; user-select:none; pointer-events:none; }
.u01-pin-layer { position:absolute; inset:0; pointer-events:none; }

/* Pinpoint Marker (stays 14px regardless of zoom via --spotter-scale) */
.spotter-pin-dot {
  position:absolute;
  transform:translate(-50%,-50%) scale(calc(1 / var(--spotter-scale, 1)));
  width:14px; height:14px; padding:0; border-radius:50%;
  border:1.5px solid #5eead4; background:rgba(13,23,30,0.92); color:#ffffff;
  font-weight:800; font-size:8.5px; line-height:1;
  display:flex; align-items:center; justify-content:center;
  cursor:pointer; pointer-events:auto; box-shadow:0 1px 4px rgba(0,0,0,0.55);
  z-index:5; transition:transform .15s ease, box-shadow .15s ease, background-color .15s ease;
}
.spotter-pin-dot::before { content:''; position:absolute; inset:-6px; }
.spotter-pin-dot.visited { background:#115e59; }
.spotter-pin-dot:hover,
.spotter-pin-dot.selected {
  transform:translate(-50%,-50%) scale(calc(1.15 / var(--spotter-scale, 1)));
  border-color:#ffffff; background:#0f766e;
  box-shadow:0 0 0 2.5px rgba(94,234,212,0.45), 0 2px 6px rgba(0,0,0,0.65);
  z-index:15;
}

.spotter-pin-pills { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px; }
.spotter-pin-pill { width:32px; height:32px; border-radius:50%; border:1.5px solid var(--border); background:var(--surface-soft); color:var(--ink); font-size:12px; font-weight:800; display:inline-flex; align-items:center; justify-content:center; transition:all .15s ease; }
.spotter-pin-pill.seen { border-color:#10b981; }
.spotter-pin-pill.selected { background:var(--accent); border-color:var(--accent); color:#ffffff; box-shadow:0 2px 8px rgba(12,114,120,0.25); }

.u01-zoom-btn { border:1px solid #385463; background:#203647; color:#edf8fc; border-radius:7px; width:28px; height:28px; display:inline-flex; align-items:center; justify-content:center; font-weight:800; cursor:pointer; }
.u01-zoom-btn:hover { background:#2a4b5b; }
.u01-answer-box { margin-top:12px; border-radius:10px; padding:12px 14px; border:1px solid #6ee7b7; background:#ecfdf5; color:#065f46; }
.u01-answer-box p { margin:6px 0 0; font-size:13.5px; line-height:1.55; }
:root[data-theme=dark] .u01-answer-box { background:#064e3b; border-color:#10b981; color:#d1fae5; }
.u01-concept-note { margin-top:12px; padding:12px 14px; border:1px solid var(--border); border-radius:10px; background:var(--surface-soft); font-size:13px; color:var(--muted); }
.u01-concept-note strong { color:var(--ink); }
.u01-concept-note p { margin:5px 0 0; line-height:1.5; }

/* === 3. Interactive Video Lab Pattern (.sp-*, .jm-*, .nx-svg-*) === */
.sp-lab-card { margin:18px 0; padding:18px 20px; border:1px solid var(--border); border-radius:14px; background:var(--surface-soft); display:flex; flex-direction:column; gap:16px; }
.sp-lab-header { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:12px; }
.sp-lab-header h3 { margin:2px 0 4px; font-size:18px; }
.sp-lab-header p { margin:0; max-width:720px; font-size:13.5px; }
.sp-lab-layout { display:grid; grid-template-columns:minmax(0,1.65fr) minmax(260px,.95fr); gap:16px; align-items:start; }
.sp-lab-stage-panel, .sp-lab-side { border:1px solid #304456; border-radius:14px; background:#132235; color:#eef5f7; overflow:hidden; }
.sp-lab-panel-head { display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-bottom:1px solid #2c4153; gap:10px; }
.sp-lab-panel-head b { font-size:13.5px; }
.sp-lab-panel-head small { color:#9cbdc8; }
.sp-vid { position:relative; width:100%; aspect-ratio:16/9; background:#080b10; overflow:hidden; }
.sp-video-frame { position:absolute; inset:0; transform-origin:50% 50%; transition:transform .55s cubic-bezier(.2,.8,.2,1); will-change:transform; }
.sp-vid video { width:100%; height:100%; object-fit:contain; display:block; }

.sp-tools { padding:12px 15px 14px; }
.sp-actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.sp-smallbtn { background:#25394e; color:#fff; border:1px solid #547084; border-radius:9px; padding:6px 11px; font-size:12.5px; font-weight:650; }
.sp-smallbtn:hover, .sp-smallbtn:focus-visible { background:#36556c; }
.sp-smallbtn.primary { background:#54cbb5; color:#062729; border-color:#54cbb5; }
.sp-speed-label { margin-left:auto; font-size:12.5px; color:#afcad5; display:flex; align-items:center; gap:6px; }
.sp-speed-label select { background:#1d3348; color:#fff; padding:5px 7px; border-radius:6px; border:1px solid #476479; }
.sp-time { font-variant-numeric:tabular-nums; color:#d6e9ec; font-size:12.5px; }
.sp-zoom-row { display:flex; align-items:center; gap:10px; margin-top:10px; flex-wrap:wrap; }
.sp-zoom-row label { color:#c6e1e8; font-size:12px; font-weight:650; }
.sp-zoom-row input { accent-color:#59d1b9; flex:1; min-width:100px; }
.sp-zoom-value { font-size:12px; min-width:33px; color:#cce5e9; font-variant-numeric:tabular-nums; }
.sp-stage-note { font-size:11.5px; color:#bed5dd; border-top:1px solid #304456; padding:11px 15px; }

.sp-lab-side { padding:16px; }
.sp-term-btn { border-radius:10px; padding:8px; background:#1f3448; color:#dbebed; border:1px solid #345166; text-align:left; font-size:12.5px; font-weight:600; }
.sp-term-btn[aria-pressed=true] { background:#194a4a; border-color:#71d8c7; color:#f1fffd; }
.sp-explain { margin-top:13px; border-radius:12px; background:#0b1d2b; border:1px solid #324c59; padding:13px; min-height:112px; }
.sp-explain strong { color:#79e7d3; font-size:14px; }
.sp-explain p { font-size:13.5px; color:#d5e7ee; margin:6px 0 0; line-height:1.55; }

/* Quick self-check MCQ box inside video lab & spotter choices */
.sp-quiz-box { border:1px solid var(--border); border-radius:12px; background:var(--surface); padding:16px 18px; }
.sp-quiz-box h4 { margin:0; font-size:16px; }
.sp-quiz-q { border-top:1px solid var(--border); padding:12px 0 4px; margin-top:10px; }
.sp-quiz-q b { font-size:13.5px; }
.sp-quiz-choices { display:flex; gap:8px; flex-wrap:wrap; margin-top:8px; }
.sp-quiz-choices button { border:1px solid var(--border); background:var(--surface-soft); color:var(--ink); border-radius:8px; padding:7px 12px; font-size:13px; font-weight:600; }
.sp-quiz-choices button.correct { border-color:#10b981; background:#d1fae5; color:#065f46; }
.sp-quiz-choices button.wrong { border-color:#f97316; background:#ffedd5; color:#9a3412; }
:root[data-theme=dark] .sp-quiz-choices button.correct { background:#064e3b; color:#d1fae5; }
:root[data-theme=dark] .sp-quiz-choices button.wrong { background:#7c2d12; color:#ffedd5; }
.sp-quiz-feedback { font-size:12.5px; margin:7px 0 4px; color:var(--muted); }

/* SVG Overlay Callouts for 480x270 viewBox */
.nx-svg-overlay { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.jm-status-chip { background:#143449; border:1px solid #345363; border-radius:999px; padding:5px 11px; font-size:11.5px; font-weight:800; color:#baf2ea; }
.jm-status-chip.warn { color:#f7d799; border-color:#675633; background:#262115; }
.jm-lesson-strip { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
.jm-lesson-tab { display:flex; flex-direction:column; gap:2px; padding:9px 11px; }
.jm-lesson-tab strong { font-size:12.5px; color:inherit; }
.jm-lesson-tab span { font-size:11px; color:#9cbdc8; }
.jm-lesson-tab[aria-selected=true] { background:#194a4a; border-color:#71d8c7; color:#f1fffd; }
.jm-callout-line { stroke:rgba(209,234,238,0.58); stroke-width:.75; stroke-dasharray:2.5 2.9; stroke-linecap:round; }
.jm-callout-dot { fill:#45ddc8; stroke:#0b1f2a; stroke-width:.65; }
.jm-callout-box { fill:rgba(8,31,44,0.82); stroke:rgba(146,223,212,0.52); stroke-width:.55; }
.jm-callout-text { fill:#e5fbf8; font-size:7.3px; font-weight:700; }
.jm-side-block { margin-top:12px; }
.jm-side-block h4 { font-size:14px; color:#eef5f7; margin:0 0 6px; }
.jm-side-block p { margin:0; font-size:13px; line-height:1.5; color:#bfd4dd; }
.jm-muscles-list { display:flex; flex-direction:column; }
.jm-muscle-item { padding:7px 0; border-bottom:1px solid #264256; font-size:12.5px; line-height:1.45; }
.jm-muscle-item:last-child { border-bottom:0; padding-bottom:0; }
.jm-muscle-item strong { display:block; color:#ffffff; }
.jm-muscle-item span { color:#b2cbd5; }
.jm-caveat { margin-top:12px; border:1px solid #46533f; background:#211f16; border-radius:10px; padding:10px 12px; color:#e9d6aa; font-size:12.5px; line-height:1.45; }

/* Responsive & Mobile Touch Rules */
@media (max-width:1180px) { .embedded-spotter-grid { grid-template-columns:minmax(300px,1fr) 340px; } }
@media (max-width:960px) { .sp-lab-layout { grid-template-columns:1fr; } .jm-lesson-strip { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:860px) { .embedded-spotter-grid { grid-template-columns:1fr; } .embedded-spotter-detail { border-left:0; border-top:1px solid var(--border); } }
@media (max-width:750px) { .u01-zoom-btn, .spotter-pin-pill { min-width:44px; min-height:44px; } .u01-pin::before, .spotter-pin-dot::before { inset:-10px; } }
@media (max-width:560px) { .jm-lesson-strip { grid-template-columns:1fr; } }
```

---

## 4. Visual Spotter Blueprint (`*Spotters.json` + `*SpotterLab.tsx`)

### A. Station & Target JSON Schema (`*Spotters.json`)

Every Visual Spotter dataset uses this exact shape (`x` and `y` are percentages `0`–`100` relative to the `16:9` container):

```json
[
  {
    "id": "elbow",
    "title": "Elbow flexion & extension",
    "subtitle": "Upper limb · Joint and flexor anatomy",
    "objective": "Identify the relevant visible muscle groups and the elbow region.",
    "caution": "This is a static generated illustration. Individual deep planes are not fully verified.",
    "imageFile": "spotter_01_elbow.webp",
    "targets": [
      {
        "pin": "A",
        "x": 55,
        "y": 32,
        "ask": "Identify the prominent upper-arm flexor muscle region marked A.",
        "options": [
          "Biceps brachii",
          "Triceps brachii",
          "Pronator quadratus",
          "Deltoid"
        ],
        "correct": 0,
        "detail": "Biceps brachii contributes to elbow flexion and is a powerful forearm supinator."
      }
    ]
  }
]
```

### B. React TSX Pattern (`*SpotterLab.tsx`)

```tsx
import { useEffect, useState, type CSSProperties } from 'react';
import { assetUrl } from '../../lib/assets';
import stationsData from './yourTopicSpotters.json';

type SpotterTarget = {
  pin: string;
  x: number;
  y: number;
  ask: string;
  options: string[];
  correct: number;
  detail: string;
};

type SpotterStation = {
  id: string;
  title: string;
  subtitle: string;
  objective: string;
  caution: string;
  imageFile: string;
  targets: SpotterTarget[];
};

const STATIONS = stationsData as SpotterStation[];
const STORAGE_KEY = 'pg_<topic>_visual_spotters_v1';

export function YourTopicSpotterLab({ unitId, unitTitle }: { unitId: string; unitTitle: string }) {
  const [stationIndex, setStationIndex] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const [scale, setScale] = useState(1); // MUST start at 1 (normal fit)
  const [saved, setSaved] = useState<Record<string, { chosen: number; correct: boolean }>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* ignore private mode errors */
    }
  }, [saved]);

  const station = STATIONS[stationIndex];
  const target = station.targets[focusIndex] ?? station.targets[0];
  const key = `${station.id}:${target.pin}`;
  const currentAnswer = saved[key];
  const focusOrigin = `${target.x}% ${target.y}%`;

  function selectStation(idx: number) {
    setStationIndex(idx);
    setFocusIndex(0);
    setScale(1); // Reset zoom on station change
  }

  function adjustZoom(delta: number) {
    setScale((prev) => Math.max(0.8, Math.min(2.6, Number((prev + delta).toFixed(2)))));
  }

  return (
    <div className="embedded-spotter-lab u01-atlas-spotter-lab">
      {/* Header */}
      <div className="embedded-spotter-header">
        <div>
          <span className="eyebrow">{unitId} · VISUAL SPOTTER LAB</span>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px' }}>{unitTitle} — {station.title}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
            {STATIONS.length} illustrated stations · pinpoint anatomical questions.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="learning-control" onClick={() => setScale(1)}>
            Fit image
          </button>
          <button type="button" className="learning-control" onClick={() => setSaved({})}>
            Reset answers
          </button>
        </div>
      </div>

      {/* Station Switcher */}
      <div className="u01-topic-bar" role="tablist" aria-label="Spotter stations">
        {STATIONS.map((st, idx) => (
          <button
            key={st.id}
            type="button"
            role="tab"
            aria-selected={stationIndex === idx}
            className={`learning-control ${stationIndex === idx ? 'primary-action' : ''}`}
            onClick={() => selectStation(idx)}
          >
            {String(idx + 1).padStart(2, '0')} · {st.title}
          </button>
        ))}
      </div>

      {/* 2-Column Workspace: Dark Stage + Detail Panel */}
      <div className="embedded-spotter-grid">
        <section className="embedded-spotter-stage" aria-label="Illustrated spotter station stage">
          <div className="embedded-spotter-stage-bar">
            <span style={{ color: '#e2e8f0', fontSize: '12px', fontWeight: 700 }}>
              Station {stationIndex + 1} of {STATIONS.length} · {station.title}
            </span>
            <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>{station.subtitle}</span>
          </div>

          <div className="u01-atlas-viewport">
            <div
              className="u01-atlas-canvas"
              style={
                {
                  transformOrigin: scale <= 1 ? '50% 50%' : focusOrigin,
                  transform: `scale(${scale})`,
                  '--spotter-scale': scale,
                } as CSSProperties & { '--spotter-scale': number }
              }
            >
              <img
                src={assetUrl(`media/<topic_slug>/${station.imageFile}`)}
                alt={`Anatomical spotter visual for ${station.title}`}
                draggable={false}
                style={{ objectFit: 'contain' }}
              />
              <div className="u01-pin-layer">
                {station.targets.map((t, idx) => (
                  <button
                    key={t.pin}
                    type="button"
                    aria-label={`Identify structure at pin ${t.pin}`}
                    aria-pressed={idx === focusIndex}
                    className={`spotter-pin-dot ${saved[`${station.id}:${t.pin}`] ? 'visited' : ''} ${idx === focusIndex ? 'selected' : ''}`}
                    style={{ left: `${t.x}%`, top: `${t.y}%` }}
                    onClick={() => setFocusIndex(idx)}
                  >
                    {t.pin}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="embedded-spotter-stage-bar">
            <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>
              Pins stay fixed as compact pinpoints so marked anatomy remains visible.
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button type="button" aria-label="Zoom out" className="u01-zoom-btn" onClick={() => adjustZoom(-0.2)}>−</button>
              <strong style={{ color: '#e2e8f0', fontSize: '12px', minWidth: '46px', textAlign: 'center' }}>
                {Math.round(scale * 100)}%
              </strong>
              <button type="button" aria-label="Zoom in" className="u01-zoom-btn" onClick={() => adjustZoom(0.2)}>+</button>
            </div>
          </div>
        </section>

        <aside className="embedded-spotter-detail" aria-label="Visual identification question and station guide">
          <div className="spotter-pin-pills" role="group" aria-label="Station pins">
            {station.targets.map((t, idx) => (
              <button
                key={t.pin}
                type="button"
                className={`spotter-pin-pill ${idx === focusIndex ? 'selected' : ''} ${saved[`${station.id}:${t.pin}`] ? 'seen' : ''}`}
                onClick={() => setFocusIndex(idx)}
              >
                {t.pin}
              </button>
            ))}
          </div>

          <span className="eyebrow">VISUAL IDENTIFICATION · PIN {target.pin}</span>
          <h3 style={{ margin: '6px 0 12px', fontSize: '16.5px', lineHeight: 1.4 }}>{target.ask}</h3>

          <div className="sp-quiz-choices" style={{ flexDirection: 'column', display: 'grid', gap: '8px' }}>
            {target.options.map((opt, idx) => {
              const answered = Boolean(currentAnswer);
              const cls = answered && idx === target.correct ? 'correct' : answered && !currentAnswer?.correct && idx === currentAnswer?.chosen ? 'wrong' : '';
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  disabled={answered}
                  style={{ textAlign: 'left', padding: '10px 12px' }}
                  onClick={() => setSaved((prev) => ({ ...prev, [key]: { chosen: idx, correct: idx === target.correct } }))}
                >
                  {String.fromCharCode(65 + idx)}. {opt}
                </button>
              );
            })}
          </div>

          {currentAnswer && (
            <div className="u01-answer-box" aria-live="polite">
              <strong>{currentAnswer.correct ? 'Correct.' : 'Review answer.'}</strong>{' '}
              <span>{target.options[target.correct]}.</span>
              <p>{target.detail}</p>
            </div>
          )}

          <div className="u01-concept-note">
            <strong>Station guide:</strong>
            <p>{station.objective}</p>
            <p style={{ marginTop: '6px' }}><strong>Review note:</strong> {station.caution}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
```

---

## 5. Interactive Video / Animation Lab Blueprint (`*InteractiveLab.tsx`)

Reference implementation: `frontend/src/features/content/JointMovementsInteractiveLab.tsx` and `SpecialCompoundInteractiveLab.tsx`.

### Key Structure Checklist
1. **Outer wrapper:** `<section className="sp-lab-card">`
2. **Header:** `.sp-lab-header` with `.callout-eyebrow`, `<h3>`, brief muted instruction stating animations open at normal `1.0×` view, plus `.jm-status-chip` (`usable` vs `warn`).
3. **Clip Switcher Bar:** `.jm-lesson-strip` (`role="tablist"`) with `.sp-term-btn.jm-lesson-tab` (`aria-selected`) buttons. Switching clips resets `currentTime = 0`, `scale = 1`, and pauses playback cleanly.
4. **Main 2-Column Layout (`.sp-lab-layout`):**
   - **Left Stage (`.sp-lab-stage-panel`):**
     - `.sp-lab-panel-head` (`<b>` clip title + `<small>` anatomical region)
     - `.sp-vid` (`aspect-ratio: 16/9`, `#080b10`)
     - `.sp-video-frame` with inline `transformOrigin: scale <= 1 ? '50% 50%' : focusOrigin` and `transform: scale(${scale})`
     - `<video playsInline loop muted preload="metadata" src={assetUrl(...)} />`
     - Optional `<svg className="nx-svg-overlay" viewBox="0 0 480 270">` rendered **only when** `labelsOn && scale <= 1.01`, using `.jm-callout-line`, `.jm-callout-dot`, `.jm-callout-box`, `.jm-callout-text`.
     - `.sp-tools`:
       - `.sp-actions`: `▶ Play / ❚❚ Pause` (`.sp-smallbtn.primary`), `↺ Restart`, `−2s`, `+2s`, `Focus: Off/On` (`1.3×` toggle), `Labels: On/Off`, `Fullscreen`, `.sp-speed-label` (`0.5×`–`1.5×`), `.sp-time` (`0:00 / 0:08`).
       - `.sp-zoom-row` for **Timeline** (`<input type="range" />`).
       - `.sp-zoom-row` for **Manual zoom** (`min={1} max={2} step={0.1}` displaying `${scale.toFixed(1)}×`).
     - `.sp-stage-note` explaining label visibility / zoom behavior or asset fallback error.
   - **Right Side Breakdown (`.sp-lab-side`):**
     - Active phase card `.sp-explain` (`aria-live="polite"`) synced to `currentTime`
     - `.jm-side-block` for Learning objective
     - `.jm-side-block` + `.jm-muscles-list` / `.jm-muscle-item`
     - `.jm-caveat` amber visual-review caution box
5. **Quick Self-Check Card (`.sp-quiz-box`):**
   - 1 focused MCQ per movement clip using `.sp-quiz-choices`, `.correct` / `.wrong`, and `.sp-quiz-feedback` (`aria-live="polite"`).

### Inline SVG Animated Diagram Alternative (No-Video Concepts)
When a concept uses procedural animated SVG instead of an `.mp4` clip (like in `GeneralAnatomyVisual.tsx`), wrap it in:
- `.ga-visual-card` → `.ga-visual-head` → `.ga-visual-controls` (tabs) → `.ga-visual-stage` (`.ga-svg-box` + `.ga-visual-info`)
- Animate parts using CSS keyframes `.ga-anim-flow`, `.ga-anim-pulse`, `.ga-anim-swing` (`--swing-angle`), or `.ga-anim-squeeze`.

---

## 6. Wiring a New Topic Into the App (`FoundationLessonPage.tsx`)

1. Import `<YourTopicInteractiveLab />` and `<YourTopicSpotterLab />` into `frontend/src/features/content/FoundationLessonPage.tsx`.
2. Inside the **Detailed Study** pane (`mode === 'reading'`), render the interactive lab keyed by `current.id`:
   ```tsx
   {current.id === 'ANAT-S01-C01-U0X-s1' && <YourTopicInteractiveLab />}
   ```
3. Inside the **Visual Spotters** pane (`mode === 'spotters'`, inside the non-guest branch), mount your spotter lab for that `lesson.unitId`:
   ```tsx
   ) : lesson.unitId === 'ANAT-S01-C01-U0X' && lesson.spotterSet ? (
     <section className="learning-pane" style={{ padding: 0, overflow: 'hidden' }} aria-label="Practical exam spotter stations">
       <YourTopicSpotterLab unitId={lesson.unitId} unitTitle={lesson.title} sessionId={current.id} spotterSet={lesson.spotterSet} />
     </section>
   ```
4. Verify before pushing:
   ```bash
   npm --prefix frontend run typecheck
   npm --prefix frontend run test:phase2
   npm --prefix frontend run build
   ```
