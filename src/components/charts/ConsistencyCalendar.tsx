'use client';

import { useMemo, useState } from 'react';
import { format, parseISO, subWeeks, startOfWeek, addDays, addWeeks } from 'date-fns';

interface CalendarDataPoint {
  date: string;
  count: number;
  volume: number;
}

interface ConsistencyCalendarProps {
  data: CalendarDataPoint[];
  weeks?: number;
}

const INTENSITY_COLORS = {
  empty: '#18181b',
  low: '#14532d',
  medium: '#15803d',
  high: '#22c55e',
  veryHigh: '#4ade80',
};

const DAY_LABELS = ['', 'M', '', 'W', '', 'F', ''];

function getIntensityColor(volume: number, maxVolume: number): string {
  if (volume === 0) return INTENSITY_COLORS.empty;
  const ratio = volume / maxVolume;
  if (ratio < 0.25) return INTENSITY_COLORS.low;
  if (ratio < 0.5) return INTENSITY_COLORS.medium;
  if (ratio < 0.75) return INTENSITY_COLORS.high;
  return INTENSITY_COLORS.veryHigh;
}

function getIntensityLabel(volume: number, maxVolume: number): string {
  if (volume === 0) return 'No activity';
  const ratio = volume / maxVolume;
  if (ratio < 0.25) return 'Light';
  if (ratio < 0.5) return 'Moderate';
  if (ratio < 0.75) return 'Heavy';
  return 'Very Heavy';
}

export default function ConsistencyCalendar({ data, weeks = 52 }: ConsistencyCalendarProps) {
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    date: string;
    count: number;
    volume: number;
  } | null>(null);

  const { grid, monthLabels, maxVolume } = useMemo(() => {
    const dataMap = new Map<string, CalendarDataPoint>();
    for (const point of data) {
      dataMap.set(point.date, point);
    }

    const maxVol = Math.max(...data.map((d) => d.volume), 1);

    const today = new Date();
    const start = startOfWeek(subWeeks(today, weeks - 1), { weekStartsOn: 0 });

    const gridData: Array<Array<{
      date: Date;
      dateStr: string;
      count: number;
      volume: number;
    }>> = [];

    const months: Array<{ label: string; colIndex: number }> = [];
    let lastMonth = -1;

    for (let w = 0; w < weeks; w++) {
      const weekStart = addWeeks(start, w);
      const weekData: typeof gridData[0] = [];

      for (let d = 0; d < 7; d++) {
        const day = addDays(weekStart, d);
        const dateStr = format(day, 'yyyy-MM-dd');
        const point = dataMap.get(dateStr);

        weekData.push({
          date: day,
          dateStr,
          count: point?.count || 0,
          volume: point?.volume || 0,
        });

        // Track month labels
        if (d === 0 && day.getMonth() !== lastMonth) {
          lastMonth = day.getMonth();
          months.push({
            label: format(day, 'MMM'),
            colIndex: w,
          });
        }
      }

      gridData.push(weekData);
    }

    return { grid: gridData, monthLabels: months, maxVolume: maxVol };
  }, [data, weeks]);

  const cellSize = 13;
  const cellGap = 3;
  const labelWidth = 28;
  const headerHeight = 20;

  const totalWidth = labelWidth + grid.length * (cellSize + cellGap);
  const totalHeight = headerHeight + 7 * (cellSize + cellGap);

  return (
    <div className="relative w-full overflow-x-auto">
      <svg
        width={totalWidth}
        height={totalHeight}
        className="select-none"
        style={{ minWidth: totalWidth }}
      >
        {/* Month labels */}
        {monthLabels.map((month, i) => (
          <text
            key={`month-${i}`}
            x={labelWidth + month.colIndex * (cellSize + cellGap)}
            y={14}
            className="text-[10px]"
            fill="#a1a1aa"
            fontSize={10}
          >
            {month.label}
          </text>
        ))}

        {/* Day labels */}
        {DAY_LABELS.map((label, i) => (
          <text
            key={`day-${i}`}
            x={0}
            y={headerHeight + i * (cellSize + cellGap) + cellSize - 2}
            className="text-[10px]"
            fill="#71717a"
            fontSize={10}
          >
            {label}
          </text>
        ))}

        {/* Grid cells */}
        {grid.map((week, wIdx) =>
          week.map((day, dIdx) => {
            const isFuture = day.date > new Date();
            if (isFuture) return null;

            const x = labelWidth + wIdx * (cellSize + cellGap);
            const y = headerHeight + dIdx * (cellSize + cellGap);

            return (
              <rect
                key={`${wIdx}-${dIdx}`}
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                rx={2}
                ry={2}
                fill={getIntensityColor(day.volume, maxVolume)}
                className="transition-colors cursor-pointer hover:brightness-125"
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltip({
                    x: rect.left + rect.width / 2,
                    y: rect.top,
                    date: day.dateStr,
                    count: day.count,
                    volume: day.volume,
                  });
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })
        )}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: tooltip.x,
            top: tooltip.y - 8,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div
            className="px-3 py-2 text-xs shadow-lg rounded-lg"
            style={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              color: '#fafafa',
            }}
          >
            <p className="font-medium text-zinc-300">
              {format(parseISO(tooltip.date), 'EEEE, MMM d, yyyy')}
            </p>
            {tooltip.count > 0 ? (
              <>
                <p className="text-zinc-100 mt-0.5">
                  {tooltip.count} workout{tooltip.count !== 1 ? 's' : ''}
                </p>
                <p className="text-zinc-400">
                  {tooltip.volume.toLocaleString()} lbs total volume
                </p>
                <p className="text-zinc-400">
                  {getIntensityLabel(tooltip.volume, maxVolume)}
                </p>
              </>
            ) : (
              <p className="text-zinc-500 mt-0.5">Rest day</p>
            )}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-1.5 mt-3 text-xs text-zinc-500 justify-end">
        <span>Less</span>
        {[
          INTENSITY_COLORS.empty,
          INTENSITY_COLORS.low,
          INTENSITY_COLORS.medium,
          INTENSITY_COLORS.high,
          INTENSITY_COLORS.veryHigh,
        ].map((color, i) => (
          <div
            key={i}
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: color }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
