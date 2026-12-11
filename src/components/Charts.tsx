import React, { useState } from 'react';
import { formatIDR } from '../utils/format';

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  size?: number;
  hideBalances?: boolean;
}> = ({ slices, centerLabel, centerValue, size = 164, hideBalances = false }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const activeSlice = slices.find((s) => s.id === activeId);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-zinc-100 dark:text-zinc-800"
          />
          {total > 0 &&
            slices.map((slice) => {
              const fraction = slice.value / total;
              const dashLength = Math.max(fraction * circumference - 2, 2);
              const dashArray = `${dashLength} ${circumference}`;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += fraction * circumference;
              const isSelected = activeId === slice.id;

              return (
                <circle
                  key={slice.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="cursor-pointer transition-all duration-200"
                  opacity={activeId && !isSelected ? 0.35 : 1}
                  onMouseEnter={() => setActiveId(slice.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate max-w-[100px]">
            {activeSlice ? activeSlice.label : centerLabel}
          </span>
          <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
            {hideBalances
              ? '••••••'
              : activeSlice
                ? formatIDR(activeSlice.value, true)
                : centerValue}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 min-w-0">
        {slices.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Belum ada data kategori pada periode ini.</p>
        ) : (
          slices.slice(0, 5).map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                className={`w-full flex items-center justify-between gap-2 text-left rounded-lg px-2 py-1 transition-colors ${
                  activeId === slice.id
                    ? 'bg-zinc-100 dark:bg-zinc-800'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">
                    {slice.label}
                  </span>
                </span>
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
                  {pct}% · {hideBalances ? '••••' : formatIDR(slice.value, true)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
  remainingBalance?: number;
}

export const MonthlyBarTrendChart: React.FC<{
  data: MonthlyTrendPoint[];
  hideBalances?: boolean;
}> = ({ data, hideBalances = false }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, data.length - 1));
  const maxVal = Math.max(
    1_000_000,
    ...data.flatMap((d) => [d.income, d.expense, d.savings])
  );
  const hasRemainingSeries = data.some((d) => typeof d.remainingBalance === 'number');
  const maxTrendVal = hasRemainingSeries
    ? Math.max(1_000_000, ...data.map((d) => Math.max(0, d.remainingBalance || 0)))
    : maxVal;

  const chartHeight = 160;
  const chartWidth = 480;
  const padX = 28;
  const padY = 16;
  const usableHeight = chartHeight - padY * 2;
  const stepX = data.length > 1 ? (chartWidth - padX * 2) / (data.length - 1) : 0;

  // Trend line tracks cumulative remaining cash balance (or net cashflow fallback)
  const trendPoints = data
    .map((d, idx) => {
      const x = data.length === 1 ? chartWidth / 2 : padX + idx * stepX;
      const net =
        typeof d.remainingBalance === 'number'
          ? Math.max(0, d.remainingBalance)
          : Math.max(0, d.income - d.expense);
      const y = padY + usableHeight - (net / maxTrendVal) * usableHeight;
      return `${x},${y}`;
    })
    .join(' ');

  const activePoint = data[selectedIndex] || data[data.length - 1];

  return (
    <div className="space-y-3">
      {activePoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/70 dark:border-zinc-700/60 text-xs">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            Periode {activePoint.label}
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              Masuk: {hideBalances ? '••••' : formatIDR(activePoint.income, true)}
            </span>
            <span className="text-red-600 dark:text-red-400 font-medium">
              Keluar: {hideBalances ? '••••' : formatIDR(activePoint.expense, true)}
            </span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              Tabung: {hideBalances ? '••••' : formatIDR(activePoint.savings, true)}
            </span>
            {typeof activePoint.remainingBalance === 'number' && (
              <span className="text-zinc-800 dark:text-zinc-200 font-semibold">
                Sisa Kas: {hideBalances ? '••••' : formatIDR(activePoint.remainingBalance, true)}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="relative pt-2">
        <div className="grid grid-cols-6 gap-2 items-end h-44 px-1">
          {data.map((d, idx) => {
            const incH = Math.max(4, Math.round((d.income / maxVal) * 140));
            const expH = Math.max(4, Math.round((d.expense / maxVal) * 140));
            const savH = Math.max(4, Math.round((d.savings / maxVal) * 140));
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={d.monthKey}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`flex flex-col items-center gap-1.5 rounded-xl p-1.5 transition-colors ${
                  isSelected
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-end justify-center gap-1 h-[142px] w-full">
                  <div
                    className="w-2.5 sm:w-3 rounded-t-md bg-emerald-500 transition-all duration-200"
                    style={{ height: `${incH}px` }}
                    title={`Pemasukan: ${formatIDR(d.income)}`}
                  />
                  <div
                    className="w-2.5 sm:w-3 rounded-t-md bg-amber-400 transition-all duration-200"
                    style={{ height: `${expH}px` }}
                    title={`Pengeluaran: ${formatIDR(d.expense)}`}
                  />
                  <div
                    className="w-2.5 sm:w-3 rounded-t-md bg-blue-500 transition-all duration-200"
                    style={{ height: `${savH}px` }}
                    title={`Tabungan: ${formatIDR(d.savings)}`}
                  />
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    isSelected
                      ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {d.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Overlay trend SVG line (pointer-events-none) */}
        {data.length > 1 && (
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 top-2 w-full h-[142px]"
          >
            <polyline
              fill="none"
              stroke="#15803D"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 4"
              opacity="0.7"
              points={trendPoints}
            />
          </svg>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-600 dark:text-zinc-400 pt-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
          Pemasukan
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
          Pengeluaran
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
          Setor Tabungan
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-emerald-700" />
          Tren Sisa Kas
        </span>
      </div>
    </div>
  );
};

export const MiniSparkline: React.FC<{
  values: number[];
  color?: string;
}> = ({ values, color = '#1B8A4B' }) => {
  const safeValues = values.length > 1 ? values : [0, values[0] || 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const range = Math.max(1, max - min);
  const width = 120;
  const height = 38;
  const pad = 4;

  const pts = safeValues
    .map((v, i) => {
      const x = pad + (i / (safeValues.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / range) * (height - pad * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const areaPts = `${pad},${height - pad} ${pts} ${width - pad},${height - pad}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
      <polygon points={areaPts} fill={color} fillOpacity="0.14" />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};
