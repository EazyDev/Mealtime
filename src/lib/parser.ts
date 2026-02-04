import { ParsedWorkout, ParsedExercise, Split, MuscleGroup } from '@/types/database';

/**
 * Local workout text parser - parses natural language workout logs
 * without needing an LLM API call. Falls back to basic parsing.
 */

const SPLIT_KEYWORDS: Record<string, Split> = {
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  shoulder: 'shoulders',
  legs: 'legs',
  leg: 'legs',
  arms: 'arms',
  arm: 'arms',
  push: 'chest',
  pull: 'back',
  upper: 'other',
  lower: 'legs',
};

const MUSCLE_GROUP_KEYWORDS: Record<string, MuscleGroup> = {
  bench: 'chest',
  chest: 'chest',
  fly: 'chest',
  flye: 'chest',
  pec: 'chest',
  press: 'chest',
  pushup: 'chest',
  lat: 'back',
  row: 'back',
  pulldown: 'back',
  pullup: 'back',
  deadlift: 'back',
  hyperextension: 'back',
  'back extension': 'back',
  'bent over': 'back',
  shoulder: 'shoulders',
  lateral: 'shoulders',
  'side raise': 'shoulders',
  'front raise': 'shoulders',
  'rear delt': 'shoulders',
  overhead: 'shoulders',
  ohp: 'shoulders',
  military: 'shoulders',
  squat: 'legs',
  lunge: 'legs',
  'leg press': 'legs',
  'leg curl': 'legs',
  'leg extension': 'legs',
  calf: 'legs',
  hamstring: 'legs',
  quad: 'legs',
  glute: 'legs',
  hip: 'legs',
  curl: 'arms',
  bicep: 'arms',
  tricep: 'arms',
  extension: 'arms',
  dip: 'arms',
  skullcrusher: 'arms',
  hammer: 'arms',
  crunch: 'core',
  plank: 'core',
  'ab ': 'core',
  sit: 'core',
};

/**
 * Parse a date from the first line of workout text
 */
function parseDate(text: string): string {
  const now = new Date();
  const currentYear = now.getFullYear();

  // Try "4 feb", "4 february"
  const dayMonthMatch = text.match(
    /(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/i
  );
  if (dayMonthMatch) {
    const day = parseInt(dayMonthMatch[1]);
    const month = parseMonth(dayMonthMatch[2]);
    return `${currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Try "feb 4", "february 4"
  const monthDayMatch = text.match(
    /(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})/i
  );
  if (monthDayMatch) {
    const month = parseMonth(monthDayMatch[1]);
    const day = parseInt(monthDayMatch[2]);
    return `${currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Try "4/2", "04/02"
  const slashMatch = text.match(/(\d{1,2})\/(\d{1,2})/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1]);
    const month = parseInt(slashMatch[2]);
    return `${currentYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Default to today
  return now.toISOString().split('T')[0];
}

function parseMonth(monthStr: string): number {
  const months: Record<string, number> = {
    jan: 0, january: 0,
    feb: 1, february: 1,
    mar: 2, march: 2,
    apr: 3, april: 3,
    may: 4,
    jun: 5, june: 5,
    jul: 6, july: 6,
    aug: 7, august: 7,
    sep: 8, september: 8,
    oct: 9, october: 9,
    nov: 10, november: 10,
    dec: 11, december: 11,
  };
  return months[monthStr.toLowerCase()] ?? 0;
}

/**
 * Detect split type from first line
 */
function detectSplit(text: string): Split {
  const lower = text.toLowerCase();
  for (const [keyword, split] of Object.entries(SPLIT_KEYWORDS)) {
    if (lower.includes(keyword)) return split;
  }
  return 'other';
}

/**
 * Detect muscle group from exercise name
 */
function detectMuscleGroup(name: string, fallbackSplit?: Split): MuscleGroup {
  const lower = name.toLowerCase();
  for (const [keyword, group] of Object.entries(MUSCLE_GROUP_KEYWORDS)) {
    if (lower.includes(keyword)) return group;
  }
  // Use split as fallback if it maps to a valid muscle group
  if (fallbackSplit && fallbackSplit !== 'other') {
    return fallbackSplit as MuscleGroup;
  }
  return 'core';
}

/**
 * Check if a line is a set line (contains reps x weight pattern)
 */
function isSetLine(line: string): boolean {
  const trimmed = line.trim().toLowerCase();
  // Matches: "15x 24.8kg", "20 x 31.5", "3x set till failure", "15 reps at 30kg"
  return /^\d+\s*x\s/.test(trimmed) || /^\d+\s*reps/.test(trimmed) || /set.*fail/i.test(trimmed);
}

/**
 * Parse a set line into reps, weight, and flags
 */
function parseSetLine(line: string): { reps: number | null; weight: number | null; is_failure: boolean } {
  const trimmed = line.trim().toLowerCase();

  // Check for failure sets
  if (/(?:till|to)\s*failure/i.test(trimmed) || /fail/i.test(trimmed)) {
    // Try to get number of sets: "3x set till failure"
    const setsMatch = trimmed.match(/^(\d+)\s*x?\s*set/);
    if (setsMatch) {
      return { reps: null, weight: null, is_failure: true };
    }
    return { reps: null, weight: null, is_failure: true };
  }

  // Parse "15x 24.8kg" or "15x 24.8" or "15 x 31.5kg"
  const match = trimmed.match(/^(\d+)\s*x\s*([\d.]+)\s*(kg|lbs?)?/);
  if (match) {
    const reps = parseInt(match[1]);
    let weight = parseFloat(match[2]);
    const unit = match[3];

    // Convert lbs to kg if needed
    if (unit && unit.startsWith('lb')) {
      weight = Math.round(weight * 0.453592 * 100) / 100;
    }

    return { reps, weight, is_failure: false };
  }

  // Parse "15 reps at 30kg"
  const repsAtMatch = trimmed.match(/^(\d+)\s*reps?\s*(?:at|@)\s*([\d.]+)\s*(kg|lbs?)?/);
  if (repsAtMatch) {
    const reps = parseInt(repsAtMatch[1]);
    let weight = parseFloat(repsAtMatch[2]);
    const unit = repsAtMatch[3];
    if (unit && unit.startsWith('lb')) {
      weight = Math.round(weight * 0.453592 * 100) / 100;
    }
    return { reps, weight, is_failure: false };
  }

  return { reps: null, weight: null, is_failure: false };
}

/**
 * Main parser: converts freeform workout text to structured data
 */
export function parseWorkoutText(input: string): ParsedWorkout {
  const lines = input.split('\n').filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return {
      date: new Date().toISOString().split('T')[0],
      split: 'other',
      exercises: [],
    };
  }

  // First line: split + date
  const firstLine = lines[0];
  const date = parseDate(firstLine);
  const split = detectSplit(firstLine);

  const exercises: ParsedExercise[] = [];
  let currentExercise: ParsedExercise | null = null;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (isSetLine(line)) {
      if (currentExercise) {
        const parsed = parseSetLine(line);

        // Handle "3x set till failure" - expand to 3 individual sets
        if (parsed.is_failure && line.match(/^(\d+)\s*x?\s*set/i)) {
          const numSets = parseInt(line.match(/^(\d+)/)?.[1] || '1');
          for (let s = 0; s < numSets; s++) {
            currentExercise.sets.push({ ...parsed });
          }
        } else {
          currentExercise.sets.push(parsed);
        }
      }
    } else {
      // This is an exercise name
      if (currentExercise && currentExercise.sets.length > 0) {
        exercises.push(currentExercise);
      }

      const isUnilateral = /each|per side|single/i.test(line);
      const cleanName = line
        .replace(/\beach\b/gi, '')
        .replace(/\bper side\b/gi, '')
        .trim();

      currentExercise = {
        name: cleanName,
        muscle_group: detectMuscleGroup(cleanName, split),
        is_unilateral: isUnilateral,
        sets: [],
      };
    }
  }

  // Don't forget the last exercise
  if (currentExercise && currentExercise.sets.length > 0) {
    exercises.push(currentExercise);
  }

  return { date, split, exercises };
}
