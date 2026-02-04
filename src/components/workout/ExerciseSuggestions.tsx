'use client';

import { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Dumbbell } from 'lucide-react';

interface ExerciseSuggestion {
  name: string;
  muscle_group: string;
}

interface ExerciseSuggestionsProps {
  query: string;
  onSelect: (name: string) => void;
}

export default function ExerciseSuggestions({ query, onSelect }: ExerciseSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<ExerciseSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsVisible(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/exercises?q=${encodeURIComponent(trimmed)}`);
        if (response.ok) {
          const data = await response.json();
          const results: ExerciseSuggestion[] = data.exercises ?? data ?? [];
          setSuggestions(results);
          setIsVisible(results.length > 0);
        } else {
          setSuggestions([]);
          setIsVisible(false);
        }
      } catch {
        setSuggestions([]);
        setIsVisible(false);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsVisible(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isVisible && !isLoading) return null;

  const muscleGroupColors: Record<string, string> = {
    chest: '#ef4444',
    back: '#3b82f6',
    shoulders: '#f59e0b',
    legs: '#22c55e',
    arms: '#a855f7',
    core: '#ec4899',
    other: '#6b7280',
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'absolute left-0 right-0 z-50 mt-1',
        'bg-[#18181b] border border-[#27272a] rounded-lg',
        'shadow-lg shadow-black/50',
        'max-h-60 overflow-y-auto'
      )}
    >
      {isLoading && suggestions.length === 0 && (
        <div className="px-4 py-3 text-sm text-[#a1a1aa]">
          Searching exercises...
        </div>
      )}
      {suggestions.map((suggestion, index) => (
        <button
          key={`${suggestion.name}-${index}`}
          type="button"
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 text-left',
            'hover:bg-[#27272a] transition-colors',
            'border-b border-[#27272a] last:border-b-0',
            'min-h-[44px]'
          )}
          onClick={() => {
            onSelect(suggestion.name);
            setIsVisible(false);
          }}
        >
          <Dumbbell className="w-4 h-4 text-[#a1a1aa] flex-shrink-0" />
          <span className="text-white text-sm flex-1">{suggestion.name}</span>
          {suggestion.muscle_group && (
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium"
              style={{
                backgroundColor: `${muscleGroupColors[suggestion.muscle_group] || muscleGroupColors.other}20`,
                color: muscleGroupColors[suggestion.muscle_group] || muscleGroupColors.other,
              }}
            >
              {suggestion.muscle_group}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
