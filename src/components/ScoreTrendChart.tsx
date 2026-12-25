import type { PaperEntry } from '../types';
import { formatShortDate } from '../lib/dateUtils';

interface ScoreTrendChartProps {
  papers: PaperEntry[];
  subject: string;
}

export function ScoreTrendChart({ papers, subject }: ScoreTrendChartProps) {
  const sorted = [...papers].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  if (sorted.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '18px 10px' }}>
        Log a {subject} paper to see your score trend chart.
      </div>
    );
  }

  const width = 460;
  const height = 190;
  const padL = 38;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const pcts = sorted.map((p) => (p.maxMarks > 0 ? Math.min(100, Math.max(0, (p.score / p.maxMarks) * 100)) : 0));
  const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
  const best = Math.round(Math.max(...pcts));

  const xAt = (i: number) => (sorted.length === 1 ? padL + plotW / 2 : padL + (i / (sorted.length - 1)) * plotW);
  const yAt = (pct: number) => padT + plotH - (pct / 100) * plotH;

  const linePoints = sorted.map((_, i) => `${xAt(i)},${yAt(pcts[i])}`).join(' ');
  const areaPoints =
    sorted.length > 1
      ? `${xAt(0)},${padT + plotH} ${linePoints} ${xAt(sorted.length - 1)},${padT + plotH}`
      : '';

  const gridTicks = [0, 25, 50, 75, 100];

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <span className="subject-chip Physics">Papers: {sorted.length}</span>
        <span className="subject-chip Chemistry">Avg: {avg}%</span>
        <span className="subject-chip English">Best: {best}%</span>
      </div>
      <div className="chart-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label={`${subject} score trend chart`}>
          <defs>
            <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b7cf6" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#8b7cf6" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {gridTicks.map((t) => {
            const y = yAt(t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeDasharray={t === 0 ? undefined : '3 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.62"
                >
                  {t}%
                </text>
              </g>
            );
          })}

          {areaPoints && <polygon points={areaPoints} fill="url(#scoreAreaGrad)" />}
          {sorted.length > 1 && (
            <polyline
              points={linePoints}
              fill="none"
              stroke="#8b7cf6"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {sorted.map((p, i) => {
            const cx = xAt(i);
            const cy = yAt(pcts[i]);
            return (
              <g key={p.id}>
                <circle cx={cx} cy={cy} r="5.5" fill="#cbf078" stroke="#15161b" strokeWidth="2.2">
                  <title>
                    {p.title}: {p.score}/{p.maxMarks} ({Math.round(pcts[i])}%) — {formatShortDate(p.date)}
                  </title>
                </circle>
                <text
                  x={cx}
                  y={cy - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="currentColor"
                >
                  {Math.round(pcts[i])}%
                </text>
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="currentColor"
                  opacity="0.65"
                >
                  {formatShortDate(p.date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
