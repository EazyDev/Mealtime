'use client';

import { cn } from '@/lib/utils';
import { Lightbulb, TrendingUp } from 'lucide-react';

interface InsightsCardProps {
  insights: string[];
}

const INSIGHT_ICONS = [Lightbulb, TrendingUp];

export default function InsightsCard({ insights }: InsightsCardProps) {
  if (!insights || insights.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <h3 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-400" />
          Insights
        </h3>
        <p className="text-sm text-zinc-500 text-center py-6">
          Log more workouts to unlock insights
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h3 className="text-sm font-semibold text-zinc-200 mb-3 flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-amber-400" />
        Insights
      </h3>

      <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
        {insights.map((insight, index) => {
          const Icon = INSIGHT_ICONS[index % INSIGHT_ICONS.length];

          return (
            <div
              key={index}
              className={cn(
                'flex items-start gap-3 rounded-lg px-3 py-2.5',
                'bg-zinc-800/40 border border-zinc-800'
              )}
            >
              <div className="flex items-center justify-center w-7 h-7 rounded-md bg-amber-500/10 flex-shrink-0 mt-0.5">
                <Icon className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {insight}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
