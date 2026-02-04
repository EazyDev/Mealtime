'use client';

import { cn, formatRelativeTime } from '@/lib/utils';
import { Trophy } from 'lucide-react';

interface PersonalRecord {
  exercise_name: string;
  record_type: string;
  value: number;
  achieved_at: string;
}

interface PRListProps {
  records: PersonalRecord[];
}

const TROPHY_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  estimated_1rm: { bg: 'bg-amber-500/15', text: 'text-amber-400', label: '1RM' },
  weight: { bg: 'bg-amber-500/15', text: 'text-amber-400', label: '1RM' },
  volume: { bg: 'bg-zinc-400/15', text: 'text-zinc-300', label: 'Vol' },
  reps: { bg: 'bg-orange-600/15', text: 'text-orange-400', label: 'Reps' },
};

function formatRecordValue(type: string, value: number): string {
  switch (type) {
    case 'estimated_1rm':
    case 'weight':
      return `${value} lbs`;
    case 'volume':
      return `${value.toLocaleString()} lbs`;
    case 'reps':
      return `${value} reps`;
    default:
      return `${value}`;
  }
}

export default function PRList({ records }: PRListProps) {
  if (!records || records.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <h3 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          Personal Records
        </h3>
        <p className="text-sm text-zinc-500 text-center py-6">
          No personal records yet. Keep pushing!
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h3 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-amber-400" />
        Personal Records
      </h3>

      <div className="space-y-1 max-h-[360px] overflow-y-auto pr-1 scrollbar-thin">
        {records.map((record, index) => {
          const trophy = TROPHY_COLORS[record.record_type] || TROPHY_COLORS.weight;

          return (
            <div
              key={`${record.exercise_name}-${record.record_type}-${index}`}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5',
                'hover:bg-zinc-800/60 transition-colors'
              )}
            >
              {/* Trophy icon */}
              <div className={cn(
                'flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0',
                trophy.bg
              )}>
                <Trophy className={cn('h-4 w-4', trophy.text)} />
              </div>

              {/* Exercise info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-200 truncate">
                  {record.exercise_name}
                </p>
                <p className="text-xs text-zinc-500">
                  {formatRelativeTime(record.achieved_at)}
                </p>
              </div>

              {/* Value + type badge */}
              <div className="flex flex-col items-end flex-shrink-0">
                <span className="text-sm font-semibold text-zinc-100">
                  {formatRecordValue(record.record_type, record.value)}
                </span>
                <span className={cn(
                  'text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded',
                  trophy.bg,
                  trophy.text
                )}>
                  {trophy.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
