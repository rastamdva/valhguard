import { useId } from 'react';
import { cx } from './ui.jsx';

// Столбцы по часам. Текущий час подсвечен ярче.
export function BarChart({ values = [], color = '#8b5cf6', height = 96, labels = [] }) {
  const max = Math.max(...values, 1);
  const last = values.length - 1;
  return (
    <div className="flex items-end gap-[3px]" style={{ height }}>
      {values.map((v, i) => (
        <div key={i} className="group relative flex-1" title={labels[i] ? `${labels[i]}: ${v}` : String(v)}>
          <div
            className="w-full rounded-t-[3px] transition-all duration-500"
            style={{
              height: `${Math.max(v ? (v / max) * 100 : 4, 4)}%`,
              background: color,
              opacity: i === last ? 1 : 0.45 + (v / max) * 0.4,
            }}
          />
        </div>
      ))}
    </div>
  );
}

// Мини-график без зависимостей: линия и мягкая заливка под ней.
export function Sparkline({ values = [], color = '#8b5cf6', height = 44, className }) {
  const id = useId();
  if (values.length < 2) {
    return <div className={cx('w-full', className)} style={{ height }} />;
  }
  const width = 100;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, height - 3 - ((v - min) / range) * (height - 6)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cx('w-full overflow-visible', className)} style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
