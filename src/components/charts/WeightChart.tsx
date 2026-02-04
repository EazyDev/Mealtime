'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { format, parseISO } from 'date-fns';

interface WeightDataPoint {
  date: string;
  value: number;
  movingAvg?: number;
}

interface WeightChartProps {
  data: WeightDataPoint[];
  goalWeight?: number;
}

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

  const date = format(parseISO(label), 'MMM d, yyyy');

  return (
    <div style={tooltipStyle} className="px-3 py-2 text-sm shadow-lg">
      <p className="font-medium text-zinc-300 mb-1">{date}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-zinc-100">
          <span
            className="inline-block w-2 h-2 rounded-full mr-1.5"
            style={{ backgroundColor: entry.color }}
          />
          {entry.dataKey === 'value' ? 'Weight' : 'Avg'}:{' '}
          <span className="font-semibold">{entry.value} lbs</span>
        </p>
      ))}
    </div>
  );
}

export default function WeightChart({ data, goalWeight }: WeightChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
        No weight data available
      </div>
    );
  }

  const allValues = data.map((d) => d.value);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const padding = (maxVal - minVal) * 0.15 || 5;
  const yMin = Math.floor(minVal - padding);
  const yMax = Math.ceil(maxVal + padding);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={data}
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
          domain={[yMin, yMax]}
          tick={{ fill: '#a1a1aa', fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={48}
          tickFormatter={(val: number) => `${val}`}
        />
        <Tooltip content={<CustomTooltip />} />

        {goalWeight && (
          <ReferenceLine
            y={goalWeight}
            stroke="#f59e0b"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{
              value: `Goal: ${goalWeight}`,
              position: 'right',
              fill: '#f59e0b',
              fontSize: 11,
            }}
          />
        )}

        <Line
          type="monotone"
          dataKey="value"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={{ fill: '#3b82f6', r: 3, strokeWidth: 0 }}
          activeDot={{ fill: '#60a5fa', r: 5, strokeWidth: 2, stroke: '#1d4ed8' }}
          name="Weight"
        />

        <Line
          type="monotone"
          dataKey="movingAvg"
          stroke="#8b5cf6"
          strokeWidth={2}
          dot={false}
          strokeDasharray="0"
          name="Moving Avg"
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
