'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { getMuscleGroupColor } from '@/lib/utils';
import type { ParsedWorkout, ParsedExercise, ParsedSet } from '@/types/database';
import {
  Save,
  ArrowLeft,
  Plus,
  Minus,
  Trash2,
  Dumbbell,
} from 'lucide-react';

interface WorkoutPreviewProps {
  workout: ParsedWorkout;
  onSave: () => void;
  onEdit: () => void;
  onUpdate: (workout: ParsedWorkout) => void;
}

export default function WorkoutPreview({ workout, onSave, onEdit, onUpdate }: WorkoutPreviewProps) {
  const [savingState, setSavingState] = useState<'idle' | 'saving'>('idle');

  const handleSave = async () => {
    setSavingState('saving');
    await onSave();
  };

  const updateExerciseName = (exerciseIndex: number, name: string) => {
    const updated = { ...workout };
    updated.exercises = updated.exercises.map((ex, i) =>
      i === exerciseIndex ? { ...ex, name } : ex
    );
    onUpdate(updated);
  };

  const updateSet = (exerciseIndex: number, setIndex: number, field: keyof ParsedSet, value: number | boolean | null) => {
    const updated = { ...workout };
    updated.exercises = updated.exercises.map((ex, eIdx) => {
      if (eIdx !== exerciseIndex) return ex;
      return {
        ...ex,
        sets: ex.sets.map((set, sIdx) => {
          if (sIdx !== setIndex) return set;
          return { ...set, [field]: value };
        }),
      };
    });
    onUpdate(updated);
  };

  const addSet = (exerciseIndex: number) => {
    const updated = { ...workout };
    updated.exercises = updated.exercises.map((ex, i) => {
      if (i !== exerciseIndex) return ex;
      const lastSet = ex.sets[ex.sets.length - 1];
      const newSet: ParsedSet = {
        reps: lastSet?.reps ?? 10,
        weight: lastSet?.weight ?? 0,
        is_failure: false,
      };
      return { ...ex, sets: [...ex.sets, newSet] };
    });
    onUpdate(updated);
  };

  const removeSet = (exerciseIndex: number, setIndex: number) => {
    const updated = { ...workout };
    updated.exercises = updated.exercises.map((ex, eIdx) => {
      if (eIdx !== exerciseIndex) return ex;
      if (ex.sets.length <= 1) return ex; // Keep at least one set
      return {
        ...ex,
        sets: ex.sets.filter((_, sIdx) => sIdx !== setIndex),
      };
    });
    onUpdate(updated);
  };

  const removeExercise = (exerciseIndex: number) => {
    const updated = { ...workout };
    updated.exercises = updated.exercises.filter((_, i) => i !== exerciseIndex);
    onUpdate(updated);
  };

  const toggleFailure = (exerciseIndex: number, setIndex: number) => {
    const currentSet = workout.exercises[exerciseIndex].sets[setIndex];
    updateSet(exerciseIndex, setIndex, 'is_failure', !currentSet.is_failure);
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onEdit}
          className={cn(
            'flex items-center gap-2 text-[#a1a1aa] hover:text-white',
            'min-h-[44px] px-3 rounded-lg transition-colors'
          )}
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Back to Edit</span>
        </button>
      </div>

      {/* Workout Info */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[#a1a1aa]">{formatDate(workout.date)}</p>
            <div className="flex items-center gap-2 mt-1">
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium capitalize"
                style={{
                  backgroundColor: `${getMuscleGroupColor(workout.split)}20`,
                  color: getMuscleGroupColor(workout.split),
                }}
              >
                {workout.split} day
              </span>
              <span className="text-xs text-[#a1a1aa]">
                {workout.exercises.length} exercise{workout.exercises.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <Dumbbell className="w-6 h-6 text-[#3b82f6]" />
        </div>
      </div>

      {/* Exercise Cards */}
      <div className="flex flex-col gap-3">
        {workout.exercises.map((exercise, exerciseIndex) => (
          <ExerciseCard
            key={exerciseIndex}
            exercise={exercise}
            exerciseIndex={exerciseIndex}
            totalExercises={workout.exercises.length}
            onNameChange={(name) => updateExerciseName(exerciseIndex, name)}
            onSetChange={(setIndex, field, value) =>
              updateSet(exerciseIndex, setIndex, field, value)
            }
            onToggleFailure={(setIndex) => toggleFailure(exerciseIndex, setIndex)}
            onAddSet={() => addSet(exerciseIndex)}
            onRemoveSet={(setIndex) => removeSet(exerciseIndex, setIndex)}
            onRemoveExercise={() => removeExercise(exerciseIndex)}
          />
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 mt-2 pb-6">
        <button
          type="button"
          onClick={handleSave}
          disabled={savingState === 'saving' || workout.exercises.length === 0}
          className={cn(
            'w-full py-3 px-6 rounded-lg font-semibold text-base',
            'min-h-[44px] transition-all',
            'flex items-center justify-center gap-2',
            savingState === 'saving' || workout.exercises.length === 0
              ? 'bg-[#27272a] text-[#52525b] cursor-not-allowed'
              : 'bg-[#22c55e] text-white hover:bg-[#16a34a] active:scale-[0.98]'
          )}
        >
          {savingState === 'saving' ? (
            <>
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Saving...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Save Workout
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onEdit}
          className={cn(
            'w-full py-3 px-6 rounded-lg font-medium text-sm',
            'min-h-[44px] transition-colors',
            'bg-[#27272a] text-[#a1a1aa] border border-[#3f3f46]',
            'hover:text-white hover:border-[#52525b]'
          )}
        >
          Back to Text Input
        </button>
      </div>
    </div>
  );
}

/* ─── Exercise Card ────────────────────────────────────────────── */

interface ExerciseCardProps {
  exercise: ParsedExercise;
  exerciseIndex: number;
  totalExercises: number;
  onNameChange: (name: string) => void;
  onSetChange: (setIndex: number, field: keyof ParsedSet, value: number | boolean | null) => void;
  onToggleFailure: (setIndex: number) => void;
  onAddSet: () => void;
  onRemoveSet: (setIndex: number) => void;
  onRemoveExercise: () => void;
}

function ExerciseCard({
  exercise,
  exerciseIndex,
  totalExercises,
  onNameChange,
  onSetChange,
  onToggleFailure,
  onAddSet,
  onRemoveSet,
  onRemoveExercise,
}: ExerciseCardProps) {
  return (
    <div className="bg-[#18181b] border border-[#27272a] rounded-lg overflow-hidden">
      {/* Exercise Header */}
      <div className="flex items-center gap-3 p-4 border-b border-[#27272a]">
        <span className="text-xs text-[#52525b] font-mono w-5 text-center">
          {exerciseIndex + 1}
        </span>
        <input
          type="text"
          value={exercise.name}
          onChange={(e) => onNameChange(e.target.value)}
          className={cn(
            'flex-1 bg-transparent text-white font-medium',
            'border-0 outline-none',
            'focus:bg-[#27272a] focus:px-2 focus:py-1 focus:rounded focus:-mx-2 focus:-my-1',
            'transition-all'
          )}
        />
        <span
          className="text-xs px-2 py-0.5 rounded-full font-medium capitalize flex-shrink-0"
          style={{
            backgroundColor: `${getMuscleGroupColor(exercise.muscle_group)}20`,
            color: getMuscleGroupColor(exercise.muscle_group),
          }}
        >
          {exercise.muscle_group}
        </span>
        {totalExercises > 1 && (
          <button
            type="button"
            onClick={onRemoveExercise}
            className="text-[#52525b] hover:text-red-400 transition-colors p-1 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Remove exercise"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Sets */}
      <div className="divide-y divide-[#27272a]/50">
        {/* Set Header */}
        <div className="grid grid-cols-[40px_1fr_1fr_44px_44px] gap-2 px-4 py-2 text-xs text-[#52525b] uppercase tracking-wider">
          <span className="text-center">Set</span>
          <span>Reps</span>
          <span>Weight</span>
          <span className="text-center">Fail</span>
          <span />
        </div>

        {exercise.sets.map((set, setIndex) => (
          <SetRow
            key={setIndex}
            set={set}
            setNumber={setIndex + 1}
            onRepsChange={(reps) => onSetChange(setIndex, 'reps', reps)}
            onWeightChange={(weight) => onSetChange(setIndex, 'weight', weight)}
            onToggleFailure={() => onToggleFailure(setIndex)}
            onRemove={() => onRemoveSet(setIndex)}
            canRemove={exercise.sets.length > 1}
          />
        ))}
      </div>

      {/* Add Set */}
      <button
        type="button"
        onClick={onAddSet}
        className={cn(
          'w-full flex items-center justify-center gap-2 py-3 px-4',
          'text-[#a1a1aa] text-sm hover:text-white hover:bg-[#27272a]/50',
          'transition-colors min-h-[44px]',
          'border-t border-[#27272a]'
        )}
      >
        <Plus className="w-4 h-4" />
        Add Set
      </button>
    </div>
  );
}

/* ─── Set Row ──────────────────────────────────────────────────── */

interface SetRowProps {
  set: ParsedSet;
  setNumber: number;
  onRepsChange: (reps: number | null) => void;
  onWeightChange: (weight: number | null) => void;
  onToggleFailure: () => void;
  onRemove: () => void;
  canRemove: boolean;
}

function SetRow({
  set,
  setNumber,
  onRepsChange,
  onWeightChange,
  onToggleFailure,
  onRemove,
  canRemove,
}: SetRowProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-[40px_1fr_1fr_44px_44px] gap-2 px-4 py-2 items-center',
        set.is_failure && 'bg-red-500/5'
      )}
    >
      {/* Set Number */}
      <span
        className={cn(
          'text-sm font-mono text-center',
          set.is_failure ? 'text-red-400' : 'text-[#52525b]'
        )}
      >
        {setNumber}
      </span>

      {/* Reps */}
      <div className="flex items-center gap-1">
        <input
          type="number"
          inputMode="numeric"
          value={set.reps ?? ''}
          onChange={(e) => {
            const val = e.target.value;
            onRepsChange(val === '' ? null : parseInt(val, 10));
          }}
          className={cn(
            'w-full bg-transparent text-white text-sm',
            'border-0 outline-none',
            'focus:bg-[#27272a] focus:px-2 focus:rounded',
            'transition-all',
            '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
          )}
          placeholder="-"
        />
        <span className="text-xs text-[#52525b] flex-shrink-0">reps</span>
      </div>

      {/* Weight */}
      <div className="flex items-center gap-1">
        <input
          type="number"
          inputMode="decimal"
          step="0.1"
          value={set.weight ?? ''}
          onChange={(e) => {
            const val = e.target.value;
            onWeightChange(val === '' ? null : parseFloat(val));
          }}
          className={cn(
            'w-full bg-transparent text-white text-sm',
            'border-0 outline-none',
            'focus:bg-[#27272a] focus:px-2 focus:rounded',
            'transition-all',
            '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
          )}
          placeholder="-"
        />
        <span className="text-xs text-[#52525b] flex-shrink-0">kg</span>
      </div>

      {/* Failure Toggle */}
      <button
        type="button"
        onClick={onToggleFailure}
        className={cn(
          'flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg transition-colors',
          set.is_failure
            ? 'bg-red-500/20 text-red-400'
            : 'text-[#52525b] hover:text-[#a1a1aa]'
        )}
        aria-label={set.is_failure ? 'Mark as normal set' : 'Mark as failure set'}
        title={set.is_failure ? 'Failure set' : 'Normal set'}
      >
        <span className="text-xs font-bold">F</span>
      </button>

      {/* Remove Set */}
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        className={cn(
          'flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg transition-colors',
          canRemove
            ? 'text-[#52525b] hover:text-red-400'
            : 'text-[#27272a] cursor-not-allowed'
        )}
        aria-label="Remove set"
      >
        <Minus className="w-4 h-4" />
      </button>
    </div>
  );
}
