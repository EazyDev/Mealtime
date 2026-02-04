'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { ParsedWorkout } from '@/types/database';
import { cn } from '@/lib/utils';
import { Check, Dumbbell } from 'lucide-react';
import WorkoutInput from '@/components/workout/WorkoutInput';
import WorkoutPreview from '@/components/workout/WorkoutPreview';

type PageState = 'input' | 'preview' | 'saved';

const DRAFT_KEY = 'workout-draft';

export default function LogWorkoutPage() {
  const [pageState, setPageState] = useState<PageState>('input');
  const [inputText, setInputText] = useState('');
  const [parsedWorkout, setParsedWorkout] = useState<ParsedWorkout | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confettiPieces, setConfettiPieces] = useState<ConfettiPiece[]>([]);
  const draftSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load draft from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft.text) setInputText(draft.text);
        if (draft.workout) {
          setParsedWorkout(draft.workout);
          if (draft.state === 'preview') setPageState('preview');
        }
      }
    } catch {
      // Ignore parse errors from localStorage
    }
  }, []);

  // Auto-save draft to localStorage with debounce
  const saveDraft = useCallback(
    (text: string, workout: ParsedWorkout | null, state: PageState) => {
      if (draftSaveTimerRef.current) {
        clearTimeout(draftSaveTimerRef.current);
      }
      draftSaveTimerRef.current = setTimeout(() => {
        try {
          localStorage.setItem(
            DRAFT_KEY,
            JSON.stringify({ text, workout, state, savedAt: Date.now() })
          );
        } catch {
          // Silently fail if localStorage is full
        }
      }, 500);
    },
    []
  );

  useEffect(() => {
    if (pageState !== 'saved') {
      saveDraft(inputText, parsedWorkout, pageState);
    }
  }, [inputText, parsedWorkout, pageState, saveDraft]);

  // Clear draft on successful save
  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore
    }
  };

  // Parse workout text
  const handleParse = async () => {
    if (!inputText.trim()) return;

    setIsParsing(true);
    setParseError(null);

    try {
      const response = await fetch('/api/workouts/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Parse failed (${response.status})`);
      }

      const data = await response.json();
      const workout: ParsedWorkout = data.workout ?? data;
      setParsedWorkout(workout);
      setPageState('preview');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse workout');
    } finally {
      setIsParsing(false);
    }
  };

  // Save workout
  const handleSave = async () => {
    if (!parsedWorkout) return;

    setSaveError(null);

    try {
      const response = await fetch('/api/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...parsedWorkout,
          raw_input: inputText,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Save failed (${response.status})`);
      }

      clearDraft();
      triggerConfetti();
      setPageState('saved');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save workout');
    }
  };

  // Update parsed workout (from preview edits)
  const handleUpdate = (updated: ParsedWorkout) => {
    setParsedWorkout(updated);
  };

  // Go back to input
  const handleBackToInput = () => {
    setPageState('input');
  };

  // Start a new workout
  const handleNewWorkout = () => {
    setInputText('');
    setParsedWorkout(null);
    setParseError(null);
    setSaveError(null);
    setPageState('input');
  };

  // Confetti visual feedback
  const triggerConfetti = () => {
    const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ef4444', '#ec4899'];
    const pieces: ConfettiPiece[] = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: Math.random() * 8 + 4,
      duration: Math.random() * 1.5 + 1.5,
    }));
    setConfettiPieces(pieces);

    // Clean up confetti after animation
    setTimeout(() => setConfettiPieces([]), 3500);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] relative overflow-hidden">
      {/* Confetti Layer */}
      {confettiPieces.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50">
          {confettiPieces.map((piece) => (
            <div
              key={piece.id}
              className="absolute confetti-piece"
              style={{
                left: `${piece.left}%`,
                top: '-10px',
                width: `${piece.size}px`,
                height: `${piece.size}px`,
                backgroundColor: piece.color,
                borderRadius: Math.random() > 0.5 ? '50%' : '2px',
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-lg mx-auto px-4 py-6 pb-24">
        {/* Input State */}
        {pageState === 'input' && (
          <div className="flex flex-col gap-4">
            <WorkoutInput
              value={inputText}
              onChange={setInputText}
              onParse={handleParse}
              isLoading={isParsing}
            />

            {/* Parse Error */}
            {parseError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm text-red-400">{parseError}</p>
                <button
                  type="button"
                  onClick={() => setParseError(null)}
                  className="text-xs text-red-400/60 hover:text-red-400 mt-2 underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Preview State */}
        {pageState === 'preview' && parsedWorkout && (
          <div className="flex flex-col gap-4">
            <WorkoutPreview
              workout={parsedWorkout}
              onSave={handleSave}
              onEdit={handleBackToInput}
              onUpdate={handleUpdate}
            />

            {/* Save Error */}
            {saveError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <p className="text-sm text-red-400">{saveError}</p>
                <button
                  type="button"
                  onClick={() => setSaveError(null)}
                  className="text-xs text-red-400/60 hover:text-red-400 mt-2 underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Saved State */}
        {pageState === 'saved' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
            {/* Success Icon */}
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-[#22c55e]/20 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-[#22c55e]/30 flex items-center justify-center">
                  <Check className="w-8 h-8 text-[#22c55e]" />
                </div>
              </div>
              <div
                className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-[#3b82f6]/20 flex items-center justify-center"
              >
                <Dumbbell className="w-4 h-4 text-[#3b82f6]" />
              </div>
            </div>

            <div className="text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Workout Saved!</h2>
              <p className="text-[#a1a1aa] text-sm">
                Great session. Keep pushing those limits.
              </p>
            </div>

            {/* Workout Summary */}
            {parsedWorkout && (
              <div className="w-full bg-[#18181b] border border-[#27272a] rounded-lg p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#a1a1aa]">Exercises</span>
                  <span className="text-white font-medium">
                    {parsedWorkout.exercises.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm mt-2">
                  <span className="text-[#a1a1aa]">Total Sets</span>
                  <span className="text-white font-medium">
                    {parsedWorkout.exercises.reduce(
                      (total, ex) => total + ex.sets.length,
                      0
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm mt-2">
                  <span className="text-[#a1a1aa]">Total Volume</span>
                  <span className="text-white font-medium">
                    {parsedWorkout.exercises
                      .reduce(
                        (total, ex) =>
                          total +
                          ex.sets.reduce(
                            (setTotal, set) =>
                              setTotal + (set.reps ?? 0) * (set.weight ?? 0),
                            0
                          ),
                        0
                      )
                      .toFixed(1)}{' '}
                    kg
                  </span>
                </div>
                {parsedWorkout.exercises.some((ex) =>
                  ex.sets.some((s) => s.is_failure)
                ) && (
                  <div className="flex items-center justify-between text-sm mt-2">
                    <span className="text-[#a1a1aa]">Failure Sets</span>
                    <span className="text-red-400 font-medium">
                      {parsedWorkout.exercises.reduce(
                        (total, ex) =>
                          total + ex.sets.filter((s) => s.is_failure).length,
                        0
                      )}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 w-full">
              <button
                type="button"
                onClick={handleNewWorkout}
                className={cn(
                  'w-full py-3 px-6 rounded-lg font-semibold text-base',
                  'min-h-[44px] transition-all',
                  'bg-[#3b82f6] text-white hover:bg-[#2563eb] active:scale-[0.98]'
                )}
              >
                Log Another Workout
              </button>
              <a
                href="/"
                className={cn(
                  'w-full py-3 px-6 rounded-lg font-medium text-sm text-center',
                  'min-h-[44px] transition-colors flex items-center justify-center',
                  'bg-[#27272a] text-[#a1a1aa] border border-[#3f3f46]',
                  'hover:text-white hover:border-[#52525b]'
                )}
              >
                Back to Dashboard
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Confetti Types ───────────────────────────────────────────── */

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  color: string;
  size: number;
  duration: number;
}
