'use client';

import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, type LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  trend?: number;
  trendLabel?: string;
  icon?: LucideIcon;
  invertTrend?: boolean;
}

export default function StatCard({
  title,
  value,
  unit,
  trend,
  trendLabel,
  icon: Icon,
  invertTrend = false,
}: StatCardProps) {
  const trendIsPositive = trend !== undefined && trend > 0;
  const trendIsNegative = trend !== undefined && trend < 0;

  // For weight, down is good (invertTrend=true), so green when negative
  const isGoodTrend = invertTrend ? trendIsNegative : trendIsPositive;
  const isBadTrend = invertTrend ? trendIsPositive : trendIsNegative;

  return (
    <div className={cn(
      'rounded-xl border border-zinc-800 bg-zinc-900 p-5',
      'flex flex-col gap-2',
      'transition-colors hover:border-zinc-700'
    )}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-400">{title}</span>
        {Icon && (
          <Icon className="h-4 w-4 text-zinc-500" />
        )}
      </div>

      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-bold tracking-tight text-zinc-50">
          {value}
        </span>
        {unit && (
          <span className="text-sm font-medium text-zinc-500">{unit}</span>
        )}
      </div>

      {trend !== undefined && (
        <div className="flex items-center gap-1.5">
          {trendIsPositive ? (
            <TrendingUp className={cn(
              'h-3.5 w-3.5',
              isGoodTrend ? 'text-emerald-500' : 'text-red-500'
            )} />
          ) : trendIsNegative ? (
            <TrendingDown className={cn(
              'h-3.5 w-3.5',
              isBadTrend ? 'text-red-500' : 'text-emerald-500'
            )} />
          ) : null}
          <span className={cn(
            'text-xs font-medium',
            isGoodTrend && 'text-emerald-500',
            isBadTrend && 'text-red-500',
            !isGoodTrend && !isBadTrend && 'text-zinc-500'
          )}>
            {trend > 0 ? '+' : ''}{trend}%
          </span>
          {trendLabel && (
            <span className="text-xs text-zinc-500">{trendLabel}</span>
          )}
        </div>
      )}
    </div>
  );
}
