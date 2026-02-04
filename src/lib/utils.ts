import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalize exercise name for matching
 */
export function normalizeExerciseName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\bdb\b/g, 'dumbbell')
    .replace(/\bbb\b/g, 'barbell')
    .replace(/\boh\b/g, 'overhead')
    .replace(/pull ?down/g, 'pulldown')
    .replace(/pull ?up/g, 'pullup')
    .replace(/push ?up/g, 'pushup');
}

/**
 * Simple Levenshtein distance for fuzzy matching
 */
export function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Find best matching exercise from library
 */
export function findBestMatch(
  name: string,
  exercises: Array<{ normalized_name: string; name: string }>
): { name: string; normalized_name: string; distance: number } | null {
  const normalized = normalizeExerciseName(name);
  let bestMatch: { name: string; normalized_name: string; distance: number } | null = null;

  for (const exercise of exercises) {
    const distance = levenshteinDistance(normalized, exercise.normalized_name);
    if (!bestMatch || distance < bestMatch.distance) {
      bestMatch = { name: exercise.name, normalized_name: exercise.normalized_name, distance };
    }
  }

  return bestMatch && bestMatch.distance <= 3 ? bestMatch : null;
}

/**
 * Format date for display
 */
export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...options,
  });
}

/**
 * Format relative time
 */
export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return formatDate(d);
}

/**
 * Generate a deterministic color for a muscle group
 */
export function getMuscleGroupColor(group: string): string {
  const colors: Record<string, string> = {
    chest: '#ef4444',
    back: '#3b82f6',
    shoulders: '#f59e0b',
    legs: '#22c55e',
    arms: '#a855f7',
    core: '#ec4899',
    other: '#6b7280',
  };
  return colors[group] || colors.other;
}
