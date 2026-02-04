'use client';

import { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import {
  Activity,
  Calendar,
  Flame,
  Heart,
  Trophy,
  Weight,
} from 'lucide-react';
import StatCard from '@/components/dashboard/StatCard';
import WeightChart from '@/components/charts/WeightChart';
import VolumeChart from '@/components/charts/VolumeChart';
import ProgressChart from '@/components/charts/ProgressChart';
import ConsistencyCalendar from '@/components/charts/ConsistencyCalendar';
import PRList from '@/components/dashboard/PRList';
import InsightsCard from '@/components/dashboard/InsightsCard';

// Types for API responses
interface DashboardSummary {
  current_weight: number | null;
  weight_trend: number | null;
  body_fat: number | null;
  body_fat_trend: number | null;
  weekly_volume: number;
  previous_weekly_volume: number;
  recovery_score: number | null;
  days_since_pr: number | null;
  total_workouts: number;
  current_streak: number;
}

interface WeightDataPoint {
  date: string;
  value: number;
  movingAvg?: number;
}

interface VolumeDataPoint {
  week: string;
  chest: number;
  back: number;
  shoulders: number;
  legs: number;
  arms: number;
  core: number;
}

interface ExerciseProgress {
  exercise_name: string;
  points: Array<{ date: string; estimated_1rm: number; is_pr?: boolean }>;
}

interface PersonalRecord {
  exercise_name: string;
  record_type: string;
  value: number;
  achieved_at: string;
}

interface CalendarDataPoint {
  date: string;
  count: number;
  volume: number;
}

const DATE_RANGES = [
  { label: '1W', value: '1w' },
  { label: '1M', value: '1m' },
  { label: '3M', value: '3m' },
  { label: '6M', value: '6m' },
  { label: '1Y', value: '1y' },
  { label: 'All', value: 'all' },
] as const;

type DateRange = (typeof DATE_RANGES)[number]['value'];

// Skeleton components
function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 animate-pulse">
      <div className="flex items-center justify-between mb-2">
        <div className="h-4 w-20 bg-zinc-800 rounded" />
        <div className="h-4 w-4 bg-zinc-800 rounded" />
      </div>
      <div className="h-9 w-24 bg-zinc-800 rounded mt-1" />
      <div className="h-3 w-16 bg-zinc-800 rounded mt-3" />
    </div>
  );
}

function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn(
      'rounded-xl border border-zinc-800 bg-zinc-900 p-5 animate-pulse',
      className
    )}>
      <div className="h-5 w-32 bg-zinc-800 rounded mb-4" />
      <div className="h-full min-h-[250px] bg-zinc-800/50 rounded-lg" />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 animate-pulse">
      <div className="h-5 w-32 bg-zinc-800 rounded mb-4" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-2.5">
          <div className="h-8 w-8 bg-zinc-800 rounded-lg" />
          <div className="flex-1">
            <div className="h-4 w-36 bg-zinc-800 rounded mb-1.5" />
            <div className="h-3 w-20 bg-zinc-800 rounded" />
          </div>
          <div className="h-4 w-16 bg-zinc-800 rounded" />
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [dateRange, setDateRange] = useState<DateRange>('3m');
  const [loading, setLoading] = useState(true);

  // Data state
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [weightData, setWeightData] = useState<WeightDataPoint[]>([]);
  const [volumeData, setVolumeData] = useState<VolumeDataPoint[]>([]);
  const [progressData, setProgressData] = useState<ExerciseProgress[]>([]);
  const [prRecords, setPrRecords] = useState<PersonalRecord[]>([]);
  const [calendarData, setCalendarData] = useState<CalendarDataPoint[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [goalWeight, setGoalWeight] = useState<number | undefined>(undefined);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);

    try {
      const [
        summaryRes,
        volumeRes,
        progressRes,
        prsRes,
        weightRes,
      ] = await Promise.allSettled([
        fetch('/api/dashboard/summary'),
        fetch(`/api/analytics/volume?weeks=12`),
        fetch('/api/analytics/progress'),
        fetch('/api/analytics/prs'),
        fetch('/api/health/metrics?type=weight'),
      ]);

      // Process summary
      if (summaryRes.status === 'fulfilled' && summaryRes.value.ok) {
        const data = await summaryRes.value.json();
        setSummary(data);
        if (data.insights) {
          setInsights(data.insights);
        }
      }

      // Process volume data
      if (volumeRes.status === 'fulfilled' && volumeRes.value.ok) {
        const data = await volumeRes.value.json();
        setVolumeData(data.weeks || data || []);
        if (data.calendar) {
          setCalendarData(data.calendar);
        }
      }

      // Process progress data
      if (progressRes.status === 'fulfilled' && progressRes.value.ok) {
        const data = await progressRes.value.json();
        setProgressData(data.exercises || data || []);
      }

      // Process PR records
      if (prsRes.status === 'fulfilled' && prsRes.value.ok) {
        const data = await prsRes.value.json();
        setPrRecords(data.records || data || []);
      }

      // Process weight data
      if (weightRes.status === 'fulfilled' && weightRes.value.ok) {
        const data = await weightRes.value.json();
        setWeightData(data.metrics || data || []);
        if (data.goal_weight) {
          setGoalWeight(data.goal_weight);
        }
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Compute stat card values
  const volumeTrend = summary
    ? summary.previous_weekly_volume > 0
      ? Math.round(
          ((summary.weekly_volume - summary.previous_weekly_volume) /
            summary.previous_weekly_volume) *
            100
        )
      : 0
    : undefined;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 lg:mb-8">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-zinc-50">
              Dashboard
            </h1>
            <p className="text-sm text-zinc-500 mt-1">
              Your fitness overview at a glance
            </p>
          </div>

          {/* Date range selector */}
          <div className="flex items-center gap-1 rounded-lg bg-zinc-900 border border-zinc-800 p-1">
            {DATE_RANGES.map((range) => (
              <button
                key={range.value}
                onClick={() => setDateRange(range.value)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
                  dateRange === range.value
                    ? 'bg-zinc-700 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top row: Stat Cards */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4 mb-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4 mb-6">
            <StatCard
              title="Weight"
              value={summary?.current_weight ?? '--'}
              unit="lbs"
              trend={summary?.weight_trend ?? undefined}
              trendLabel="vs last week"
              icon={Weight}
              invertTrend
            />
            <StatCard
              title="Body Fat"
              value={summary?.body_fat ?? '--'}
              unit="%"
              trend={summary?.body_fat_trend ?? undefined}
              trendLabel="vs last month"
              icon={Activity}
              invertTrend
            />
            <StatCard
              title="Weekly Volume"
              value={
                summary?.weekly_volume
                  ? summary.weekly_volume >= 1000
                    ? `${(summary.weekly_volume / 1000).toFixed(1)}k`
                    : summary.weekly_volume
                  : '--'
              }
              unit="lbs"
              trend={volumeTrend}
              trendLabel="vs last week"
              icon={Flame}
            />
            <StatCard
              title="Recovery"
              value={summary?.recovery_score ?? '--'}
              unit="%"
              icon={Heart}
            />
            <StatCard
              title="Days Since PR"
              value={summary?.days_since_pr ?? '--'}
              icon={Trophy}
            />
          </div>
        )}

        {/* Second row: Weight chart (hero) + Consistency heatmap */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 mb-6">
            <ChartSkeleton className="lg:col-span-2" />
            <ChartSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 mb-6">
            {/* Weight Trend Chart - Large Hero */}
            <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <h3 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
                <Weight className="h-4 w-4 text-blue-400" />
                Weight Trend
              </h3>
              <div className="h-[300px] lg:h-[340px]">
                <WeightChart data={weightData} goalWeight={goalWeight} />
              </div>
            </div>

            {/* Consistency Heatmap */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <h3 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-400" />
                Consistency
              </h3>
              <div className="overflow-x-auto">
                <ConsistencyCalendar
                  data={calendarData}
                  weeks={dateRange === '1w' ? 4 : dateRange === '1m' ? 8 : dateRange === '3m' ? 13 : dateRange === '6m' ? 26 : 52}
                />
              </div>
              {summary && (
                <div className="mt-4 pt-3 border-t border-zinc-800 flex justify-between text-xs">
                  <div>
                    <span className="text-zinc-500">Total workouts</span>
                    <p className="text-zinc-200 font-semibold text-lg">
                      {summary.total_workouts}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-zinc-500">Current streak</span>
                    <p className="text-zinc-200 font-semibold text-lg">
                      {summary.current_streak} days
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Third row: Volume by muscle group + Progressive overload */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 mb-6">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 mb-6">
            {/* Volume by Muscle Group */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <h3 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
                <Flame className="h-4 w-4 text-red-400" />
                Volume by Muscle Group
              </h3>
              <div className="h-[300px]">
                <VolumeChart data={volumeData} />
              </div>
            </div>

            {/* Progressive Overload */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <h3 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
                <Activity className="h-4 w-4 text-purple-400" />
                Progressive Overload
              </h3>
              <div className="h-[300px]">
                <ProgressChart data={progressData} />
              </div>
            </div>
          </div>
        )}

        {/* Fourth row: PR List + Insights */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            <ListSkeleton />
            <ListSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            <PRList records={prRecords} />
            <InsightsCard insights={insights} />
          </div>
        )}
      </div>
    </div>
  );
}
