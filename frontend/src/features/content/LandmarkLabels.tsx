type Landmark = {
  pin: string;
  x: number;
  y: number;
  options: string[];
  correct: number;
};

export function LandmarkLabels({ targets, selected, spineInset = false }: {
  targets: Landmark[];
  selected?: Landmark;
  spineInset?: boolean;
}) {
  // Put the lowest pin's label below the slice and order the upper pair left to right.
  const [bottom, ...upper] = [...targets].sort((a, b) => b.y - a.y);
  upper.sort((a, b) => a.x - b.x);
  return (
    <svg className="nx-svg-overlay" viewBox="0 0 480 270" aria-hidden="true">
      {targets.map(item => {
        if (selected && item !== selected) return null;
        // The abdominal video reserves 16% for the spine. The study still fills the entire stage.
        const x = (spineInset ? 16 + item.x * 0.84 : item.x) * 4.8;
        const y = (spineInset ? 8 + item.y * 0.84 : item.y) * 2.7;
        const below = item === bottom;
        const cx = below ? (spineInset ? 278 : 240) : item === upper[0] ? (spineInset ? 188 : 101) : 369;
        const cy = below ? 254 : 16;
        const boxWidth = 200;
        const boxX = Math.max(4, Math.min(480 - boxWidth - 4, cx - boxWidth / 2));
        return (
          <g key={item.pin}>
            <line className="jm-callout-line" x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: '#dcfffa', strokeWidth: 1.2 }} />
            <circle className="jm-callout-dot" cx={x} cy={y} r={selected ? 5 : 3.5} />
            <rect className="jm-callout-box" x={boxX} y={cy - 12} width={boxWidth} height={24} rx={5} />
            <text className="jm-callout-text" style={{ fontSize: 10.5 }} x={boxX + boxWidth / 2} y={cy + 4} textAnchor="middle">
              {item.pin} · {item.options[item.correct]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
