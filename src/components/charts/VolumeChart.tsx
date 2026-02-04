'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

interface VolumeDataPoint {
  week: string;
  chest: number;
  back: number;
  shoulders: number;
  legs: number;
  arms: number;
  core: number;
}

interface VolumeChartProps {
  data: VolumeDataPoint[];
}

const MUSCLE_COLORS: Record<string, string> = {
  chest: '#ef4444',
  back: '#3b82f6',
  shoulders: '#f59e0b',
  legs: '#22c55e',
  arms: '#a855f7',
  core: '#ec4899',
};

const MUSCLE_LABELS: Record<string, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  legs: 'Legs',
  arms: 'Arms',
  core: 'Core',
};

const tooltipStyle = {
  backgroundColor: '#18181b',
  border: '1px solid #27272a',
  borderRadius: '8px',
  color: '#fafafa',
};

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload || !label) return null;

  const total = payload.reduce((sum, entry) => sum + entry.value, 0);

  return (
    <div style={tooltipStyle} className="px-3 py-2 text-sm shadow-lg">
      <p className="font-medium text-zinc-300 mb-1.5">Week of {label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-zinc-100">
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block w-2 h-2 rounded-sm"
              style={{ backgroundColor: entry.color }}
            />
            {MUSCLE_LABELS[entry.dataKey] || entry.dataKey}
          </span>
          <span className="font-mono text-xs">
            {entry.value.toLocaleString()} lbs
          </span>
        </div>
      ))}
      <div className="mt-1.5 pt-1.5 border-t border-zinc-700 flex justify-between text-zinc-300">
        <span className="font-medium">Total</span>
        <span className="font-mono text-xs font-semibold">
          {total.toLocaleString()} lbs
        </span>
      </div>
    </div>
  );
}

function CustomLegend({ payload }: {
  payload?: Array<{ value: string; color: string }>;
}) {
  if (!payload) return null;

  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
      {payload.map((entry) => (
        <span key={entry.value} className="flex items-center gap-1.5 text-xs text-zinc-400">
          <span
            className="inline-block w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: entry.color }}
          />
          {MUSCLE_LABELS[entry.value] || entry.value}
        </span>
      ))}
    </div>
  );
}

export default function VolumeChart({ data }: VolumeChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
        No volume data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#27272a"
          vertical={false}
        />
        <XAxis
          dataKey="week"
          tick={{ fill: '#a1a1aa', fontSize: 12 }}
          tickLine={false}
          axisLine={{ stroke: '#27272a' }}
          interval="preserveStartEnd"
          minTickGap={30}
        />
        <YAxis
          tick={{ fill: '#a1a1aa', fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(val: number) =>
            val >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`
          }
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend content={<CustomLegend />} />

        {Object.entries(MUSCLE_COLORS).map(([key, color]) => (
          <Bar
            key={key}
            dataKey={key}
            stackId="volume"
            fill={color}
            radius={key === 'core' ? [2, 2, 0, 0] : [0, 0, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
