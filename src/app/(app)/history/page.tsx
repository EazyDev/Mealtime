'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Dumbbell } from 'lucide-react';
import { cn } from '@/lib/utils';
import WorkoutCard from '@/components/workout/WorkoutCard';
import type { WorkoutSessionWithSets, Split } from '@/types/database';

// ─── Constants ───────────────────────────────────────────────────────────────

const SPLIT_OPTIONS: { value: Split | 'all'; label: string; color: string }[] = [
  { value: 'all', label: 'All', color: 'bg-[#3f3f46] text-[#fafafa]' },
  { value: 'chest', label: 'Chest', color: 'bg-red-500/20 text-red-400' },
  { value: 'back', label: 'Back', color: 'bg-blue-500/20 text-blue-400' },
  { value: 'shoulders', label: 'Shoulders', color: 'bg-amber-500/20 text-amber-400' },
  { value: 'legs', label: 'Legs', color: 'bg-green-500/20 text-green-400' },
  { value: 'arms', label: 'Arms', color: 'bg-purple-500/20 text-purple-400' },
  { value: 'other', label: 'Other', color: 'bg-gray-500/20 text-gray-400' },
];

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function WorkoutSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="bg-[#18181b] border border-[#27272a] rounded-lg p-4 animate-pulse"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="h-4 w-24 bg-[#27272a] rounded" />
            <div className="h-5 w-16 bg-[#27272a] rounded-full" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-3 w-20 bg-[#27272a] rounded" />
            <div className="h-3 w-14 bg-[#27272a] rounded" />
            <div className="h-3 w-24 bg-[#27272a] rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-[#27272a] flex items-center justify-center mb-4">
        <Dumbbell className="w-8 h-8 text-[#71717a]" />
      </div>
      <h3 className="text-lg font-medium text-[#fafafa] mb-1">
        {filtered ? 'No matching workouts' : 'No workouts logged yet'}
      </h3>
      <p className="text-sm text-[#a1a1aa] max-w-xs">
        {filtered
          ? 'Try adjusting your filters or date range.'
          : 'Start logging your workouts to see them here!'}
      </p>
    </div>
  );
}

// ─── Page Component ──────────────────────────────────────────────────────────

export default function HistoryPage() {
  const [workouts, setWorkouts] = useState<WorkoutSessionWithSets[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [splitFilter, setSplitFilter] = useState<Split | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // ─── Fetch Workouts ──────────────────────────────────────────────────────

  const fetchWorkouts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ limit: '50' });
      if (splitFilter !== 'all') params.set('split', splitFilter);
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);

      const res = await fetch(`/api/workouts?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to fetch workouts');
      }
      const data = await res.json();
      setWorkouts(data.sessions || data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }, [splitFilter, dateFrom, dateTo]);

  useEffect(() => {
    fetchWorkouts();
  }, [fetchWorkouts]);

  // ─── Delete Handler ──────────────────────────────────────────────────────

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/workouts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setWorkouts((prev) => prev.filter((w) => w.id !== id));
    } catch {
      setError('Failed to delete workout');
    }
  };

  // ─── Filter Workouts Locally by Search Query ─────────────────────────────

  const filteredWorkouts = workouts.filter((w) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    // Search in exercise names
    const exerciseMatch = w.exercises.some((g) =>
      g.exercise.name.toLowerCase().includes(query)
    );
    // Search in split name
    const splitMatch = (w.split || '').toLowerCase().includes(query);
    // Search in notes
    const notesMatch = (w.notes || '').toLowerCase().includes(query);
    return exerciseMatch || splitMatch || notesMatch;
  });

  const hasActiveFilters =
    splitFilter !== 'all' || dateFrom !== '' || dateTo !== '' || searchQuery !== '';

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0a0a0a] pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#0a0a0a]/95 backdrop-blur-sm border-b border-[#27272a] px-4 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold text-[#fafafa]">
              Workout History
            </h1>
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                showFilters || hasActiveFilters
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa]'
              )}
            >
              <Filter className="w-3.5 h-3.5" />
              Filters
              {hasActiveFilters && (
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
              )}
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search exercises, splits, notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40"
            />
          </div>

          {/* Filters Panel */}
          {showFilters && (
            <div className="mt-3 space-y-3">
              {/* Split Filter */}
              <div>
                <label className="text-xs text-[#a1a1aa] mb-1.5 block">
                  Split Type
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SPLIT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setSplitFilter(opt.value as Split | 'all')
                      }
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
                        splitFilter === opt.value
                          ? opt.color
                          : 'bg-[#27272a] text-[#71717a] hover:text-[#a1a1aa]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Range */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-[#a1a1aa] mb-1.5 block">
                    From
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-3 py-2 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-[#a1a1aa] mb-1.5 block">
                    To
                  </label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-3 py-2 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSplitFilter('all');
                    setDateFrom('');
                    setDateTo('');
                    setSearchQuery('');
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 py-4">
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <WorkoutSkeleton />
        ) : filteredWorkouts.length === 0 ? (
          <EmptyState filtered={hasActiveFilters} />
        ) : (
          <div className="space-y-3">
            {/* Results count */}
            <p className="text-xs text-[#71717a] px-1">
              {filteredWorkouts.length} workout{filteredWorkouts.length !== 1 ? 's' : ''}
              {hasActiveFilters ? ' (filtered)' : ''}
            </p>

            {filteredWorkouts.map((session) => (
              <WorkoutCard
                key={session.id}
                session={session}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
