'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  Trophy,
  Dumbbell,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/utils';
import { calculateSetVolume, calculateTotalVolume } from '@/lib/calculations';
import type { WorkoutSessionWithSets, Split } from '@/types/database';

// ─── Split Badge Colors ──────────────────────────────────────────────────────

const SPLIT_COLORS: Record<string, { bg: string; text: string }> = {
  chest: { bg: 'bg-red-500/20', text: 'text-red-400' },
  back: { bg: 'bg-blue-500/20', text: 'text-blue-400' },
  shoulders: { bg: 'bg-amber-500/20', text: 'text-amber-400' },
  legs: { bg: 'bg-green-500/20', text: 'text-green-400' },
  arms: { bg: 'bg-purple-500/20', text: 'text-purple-400' },
  other: { bg: 'bg-gray-500/20', text: 'text-gray-400' },
};

function getSplitColor(split: Split | null) {
  return SPLIT_COLORS[split || 'other'] || SPLIT_COLORS.other;
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface WorkoutCardProps {
  session: WorkoutSessionWithSets;
  onDelete: (id: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function WorkoutCard({ session, onDelete }: WorkoutCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const splitColor = getSplitColor(session.split);

  // Calculate summary stats
  const totalExercises = session.exercises.length;
  const allSets = session.exercises.flatMap((g) => g.sets);
  const totalSets = allSets.length;
  const totalVolume = calculateTotalVolume(allSets);
  const totalPRs = allSets.filter((s) => s.is_pr).length;

  const handleDelete = () => {
    if (confirmDelete) {
      onDelete(session.id);
      setConfirmDelete(false);
    } else {
      setConfirmDelete(true);
      // Auto-dismiss confirmation after 3 seconds
      setTimeout(() => setConfirmDelete(false), 3000);
    }
  };

  return (
    <div className="bg-[#18181b] border border-[#27272a] rounded-lg overflow-hidden">
      {/* Header / Summary - always visible */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-[#1f1f23] transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-[#fafafa]">
              {formatDate(session.date)}
            </span>
            <span
              className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize',
                splitColor.bg,
                splitColor.text
              )}
            >
              {session.split || 'other'}
            </span>
            {totalPRs > 0 && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/20 text-amber-400">
                <Trophy className="w-3 h-3" />
                {totalPRs} PR{totalPRs > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-[#a1a1aa]">
            <span className="flex items-center gap-1">
              <Dumbbell className="w-3 h-3" />
              {totalExercises} exercise{totalExercises !== 1 ? 's' : ''}
            </span>
            <span>{totalSets} sets</span>
            {totalVolume > 0 && (
              <span>{totalVolume.toLocaleString()} kg vol</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-2 shrink-0">
          {expanded ? (
            <ChevronUp className="w-5 h-5 text-[#a1a1aa]" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#a1a1aa]" />
          )}
        </div>
      </button>

      {/* Expanded Detail */}
      {expanded && (
        <div className="border-t border-[#27272a]">
          {session.exercises.map((group, groupIdx) => {
            const exerciseVolume = calculateTotalVolume(group.sets);
            const exercisePRs = group.sets.filter((s) => s.is_pr).length;

            return (
              <div
                key={`${group.exercise.id}-${groupIdx}`}
                className={cn(
                  'px-4 py-3',
                  groupIdx < session.exercises.length - 1 &&
                    'border-b border-[#27272a]/50'
                )}
              >
                {/* Exercise Name */}
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium text-[#fafafa]">
                    {group.exercise.name}
                    {group.exercise.is_unilateral && (
                      <span className="text-[#a1a1aa] text-xs ml-1">
                        (each)
                      </span>
                    )}
                  </h4>
                  {exerciseVolume > 0 && (
                    <span className="text-xs text-[#a1a1aa]">
                      {exerciseVolume.toLocaleString()} kg
                    </span>
                  )}
                </div>

                {/* Sets Table */}
                <div className="space-y-1">
                  {group.sets.map((set, setIdx) => (
                    <div
                      key={`${set.id}-${setIdx}`}
                      className={cn(
                        'flex items-center gap-3 text-xs py-1 px-2 rounded',
                        set.is_pr
                          ? 'bg-amber-500/10 border border-amber-500/20'
                          : 'bg-[#0a0a0a]/30'
                      )}
                    >
                      <span className="text-[#a1a1aa] w-8 shrink-0">
                        Set {set.set_number}
                      </span>
                      <span className="text-[#fafafa] font-mono">
                        {set.reps != null ? `${set.reps} reps` : 'N/A'}
                      </span>
                      <span className="text-[#a1a1aa]">x</span>
                      <span className="text-[#fafafa] font-mono">
                        {set.weight != null ? `${set.weight} kg` : 'BW'}
                      </span>
                      {set.reps != null && set.weight != null && (
                        <span className="text-[#71717a] ml-auto">
                          {calculateSetVolume(set.reps, set.weight).toLocaleString()} kg
                        </span>
                      )}
                      {set.is_pr && (
                        <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      {set.is_failure && (
                        <span className="text-red-400 text-[10px] font-medium">
                          F
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {exercisePRs > 0 && (
                  <p className="text-[10px] text-amber-400 mt-1">
                    {exercisePRs} personal record{exercisePRs > 1 ? 's' : ''} achieved
                  </p>
                )}
              </div>
            );
          })}

          {/* Notes */}
          {session.notes && (
            <div className="px-4 py-2 border-t border-[#27272a]/50">
              <p className="text-xs text-[#a1a1aa] italic">{session.notes}</p>
            </div>
          )}

          {/* Actions */}
          <div className="px-4 py-3 border-t border-[#27272a] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDelete();
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                confirmDelete
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
              )}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmDelete ? 'Confirm Delete' : 'Delete'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
