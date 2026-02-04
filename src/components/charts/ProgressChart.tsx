'use client';

import { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceDot,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

interface ProgressPoint {
  date: string;
  estimated_1rm: number;
  is_pr?: boolean;
}

interface ExerciseProgress {
  exercise_name: string;
  points: ProgressPoint[];
}

interface ProgressChartProps {
  data: ExerciseProgress[];
  selectedExercise?: string;
}

const tooltipStyle = {
  backgroundColor: '#18181b',
  border: '1px solid #27272a',
  borderRadius: '8px',
  color: '#fafafa',
};

const EXERCISE_COLORS = [
  '#3b82f6',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#a855f7',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; payload: Record<string, unknown> }>;
  label?: string;
}) {
  if (!active || !payload || !label) return null;

  let dateStr: string;
  try {
    dateStr = format(parseISO(label), 'MMM d, yyyy');
  } catch {
    dateStr = label;
  }

  return (
    <div style={tooltipStyle} className="px-3 py-2 text-sm shadow-lg">
      <p className="font-medium text-zinc-300 mb-1">{dateStr}</p>
      {payload.map((entry, i) => (
        <p key={i} className="text-zinc-100">
          Est. 1RM:{' '}
          <span className="font-semibold">{entry.value} lbs</span>
          {Boolean((entry.payload as Record<string, unknown>)?.is_pr) && (
            <span className="ml-1.5 text-amber-400 text-xs font-semibold">PR!</span>
          )}
        </p>
      ))}
    </div>
  );
}

export default function ProgressChart({ data, selectedExercise: initialSelected }: ProgressChartProps) {
  const [selected, setSelected] = useState(initialSelected || (data.length > 0 ? data[0].exercise_name : ''));
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const exerciseData = useMemo(() => {
    const exercise = data.find((d) => d.exercise_name === selected);
    return exercise?.points || [];
  }, [data, selected]);

  const prPoints = useMemo(() => {
    return exerciseData.filter((p) => p.is_pr);
  }, [exerciseData]);

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
        No progress data available
      </div>
    );
  }

  const allValues = exerciseData.map((p) => p.estimated_1rm);
  const minVal = allValues.length > 0 ? Math.min(...allValues) : 0;
  const maxVal = allValues.length > 0 ? Math.max(...allValues) : 100;
  const padding = (maxVal - minVal) * 0.15 || 10;

  return (
    <div className="flex flex-col h-full">
      {/* Exercise selector */}
      <div className="relative mb-3">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className={cn(
            'flex items-center justify-between gap-2 w-full max-w-xs',
            'rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2',
            'text-sm text-zinc-200 hover:border-zinc-600 transition-colors'
          )}
        >
          <span className="truncate">{selected || 'Select exercise'}</span>
          <ChevronDown className={cn(
            'h-4 w-4 text-zinc-400 transition-transform',
            dropdownOpen && 'rotate-180'
          )} />
        </button>

        {dropdownOpen && (
          <div className={cn(
            'absolute z-50 mt-1 w-full max-w-xs',
            'rounded-lg border border-zinc-700 bg-zinc-800 shadow-xl',
            'max-h-48 overflow-y-auto'
          )}>
            {data.map((exercise) => (
              <button
                key={exercise.exercise_name}
                onClick={() => {
                  setSelected(exercise.exercise_name);
                  setDropdownOpen(false);
                }}
                className={cn(
                  'w-full text-left px-3 py-2 text-sm transition-colors',
                  'hover:bg-zinc-700',
                  selected === exercise.exercise_name
                    ? 'text-blue-400 bg-zinc-750'
                    : 'text-zinc-300'
                )}
              >
                {exercise.exercise_name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={exerciseData}
            margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#27272a"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tick={{ fill: '#a1a1aa', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#27272a' }}
              tickFormatter={(val: string) => {
                try {
                  return format(parseISO(val), 'MMM d');
                } catch {
                  return val;
                }
              }}
              interval="preserveStartEnd"
              minTickGap={40}
            />
            <YAxis
              domain={[Math.floor(minVal - padding), Math.ceil(maxVal + padding)]}
              tick={{ fill: '#a1a1aa', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(val: number) => `${val}`}
            />
            <Tooltip content={<CustomTooltip />} />

            <Line
              type="monotone"
              dataKey="estimated_1rm"
              stroke={EXERCISE_COLORS[0]}
              strokeWidth={2}
              dot={{ fill: EXERCISE_COLORS[0], r: 3, strokeWidth: 0 }}
              activeDot={{ fill: '#60a5fa', r: 5, strokeWidth: 2, stroke: '#1d4ed8' }}
              name="Est. 1RM"
            />

            {/* PR markers */}
            {prPoints.map((point, i) => (
              <ReferenceDot
                key={`pr-${i}`}
                x={point.date}
                y={point.estimated_1rm}
                r={6}
                fill="#f59e0b"
                stroke="#fbbf24"
                strokeWidth={2}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
