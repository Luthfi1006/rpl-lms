/**
 * ProgressRing — cincin progres persentase (kehadiran pribadi / progres kelas).
 */

export function ProgressRing({ percentage, label, caption, size = 96 }: { percentage: number; label?: string; caption?: string; size?: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const tone = clamped < 70 ? 'stroke-danger-ink' : 'stroke-primary';

  return (
    <div className="flex items-center gap-3">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? 'Persentase'} ${clamped.toFixed(0)} persen`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" className="stroke-surface-container-highest" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-on-surface font-mono font-bold" fontSize={size * 0.22}>
          {clamped.toFixed(0)}%
        </text>
      </svg>
      {(label || caption) && (
        <div className="flex flex-col">
          {label && <span className="text-sm font-semibold text-on-surface">{label}</span>}
          {caption && <span className="text-xs text-on-surface-variant">{caption}</span>}
        </div>
      )}
    </div>
  );
}
