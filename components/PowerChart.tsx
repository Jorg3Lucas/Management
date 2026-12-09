import { formatNumber } from "@/lib/format";
import type { Locale } from "@/lib/i18n/locales";
import { formatDate } from "@/lib/time";

export type PowerChartPoint = { captured_at: string; power_score: number };

const WIDTH = 760;
const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 64 };

/**
 * Gráfico de degraus do poder. Recebe apenas os aumentos (recordes), então a
 * linha nunca desce: cada degrau é um ganho real de poder.
 */
export function PowerChart({ points, locale }: { points: PowerChartPoint[]; locale: Locale }) {
  if (points.length === 0) return null;

  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const times = points.map((point) => new Date(point.captured_at).getTime());
  const firstTime = times[0];
  const lastTime = times[times.length - 1];
  const span = Math.max(1, lastTime - firstTime);

  const minPower = points[0].power_score;
  const maxPower = points[points.length - 1].power_score;
  const powerSpan = Math.max(1, maxPower - minPower);

  const x = (time: number) =>
    points.length === 1 ? PAD.left + innerW / 2 : PAD.left + ((time - firstTime) / span) * innerW;
  const y = (power: number) => PAD.top + innerH - ((power - minPower) / powerSpan) * innerH;

  const coords = points.map((point, index) => ({ x: x(times[index]), y: y(point.power_score) }));

  // Linha em degraus: sobe na data do aumento e segue reta até o próximo.
  let line = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    line += ` H ${coords[i].x.toFixed(1)} V ${coords[i].y.toFixed(1)}`;
  }
  const baseline = PAD.top + innerH;
  const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${baseline} L ${coords[0].x.toFixed(1)} ${baseline} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    ratio,
    value: Math.round(minPower + powerSpan * ratio),
    y: PAD.top + innerH - innerH * ratio,
  }));

  return (
    <svg
      className="power-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${formatNumber(minPower, locale)} → ${formatNumber(maxPower, locale)}`}
    >
      <defs>
        <linearGradient id="powerChartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {gridLines.map((grid) => (
        <g key={grid.ratio}>
          <line
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={grid.y}
            y2={grid.y}
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeDasharray={grid.ratio === 0 ? undefined : "3 4"}
          />
          <text
            x={PAD.left - 8}
            y={grid.y + 4}
            textAnchor="end"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.6"
          >
            {formatNumber(grid.value, locale)}
          </text>
        </g>
      ))}

      <path d={area} fill="url(#powerChartFill)" />
      <path
        d={line}
        fill="none"
        stroke="var(--gold)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {coords.length <= 60
        ? coords.map((coord, index) => (
            <circle
              key={index}
              cx={coord.x}
              cy={coord.y}
              r={index === coords.length - 1 ? 4 : 2.5}
              fill="var(--gold)"
            />
          ))
        : null}

      <text x={PAD.left} y={HEIGHT - 8} fontSize="11" fill="currentColor" fillOpacity="0.6">
        {formatDate(points[0].captured_at, locale)}
      </text>
      {points.length > 1 ? (
        <text
          x={WIDTH - PAD.right}
          y={HEIGHT - 8}
          fontSize="11"
          textAnchor="end"
          fill="currentColor"
          fillOpacity="0.6"
        >
          {formatDate(points[points.length - 1].captured_at, locale)}
        </text>
      ) : null}
    </svg>
  );
}
