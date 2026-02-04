import Papa from 'papaparse';
import type {
  WorkoutSessionWithSets,
  Split,
  MuscleGroup,
} from '@/types/database';

// ─── Export Types ────────────────────────────────────────────────────────────

interface CSVExportRow {
  Date: string;
  Split: string;
  Exercise: string;
  Set: number;
  Reps: string;
  'Weight (kg)': string;
  'Is PR': string;
  Notes: string;
}

// ─── Import Types ────────────────────────────────────────────────────────────

export interface ParsedCSVSession {
  date: string;
  split: Split;
  exercises: ParsedCSVExercise[];
}

export interface ParsedCSVExercise {
  name: string;
  muscle_group: MuscleGroup;
  is_unilateral: boolean;
  sets: ParsedCSVSet[];
}

export interface ParsedCSVSet {
  set_number: number;
  reps: number | null;
  weight: number | null;
  is_pr: boolean;
  is_failure: boolean;
  notes: string | null;
}

export interface ParsedRenphoMetric {
  date: string;
  metric_type: string;
  value: number;
  unit: string;
}

// ─── Split / Muscle Group Helpers ────────────────────────────────────────────

const VALID_SPLITS: Split[] = ['chest', 'back', 'shoulders', 'legs', 'arms', 'other'];
const VALID_MUSCLE_GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'legs', 'arms', 'core'];

function normalizeSplit(raw: string): Split {
  const lower = raw.toLowerCase().trim();
  if (VALID_SPLITS.includes(lower as Split)) return lower as Split;
  if (lower === 'push') return 'chest';
  if (lower === 'pull') return 'back';
  if (lower === 'upper') return 'other';
  if (lower === 'lower') return 'legs';
  return 'other';
}

function inferMuscleGroup(exerciseName: string, split: Split): MuscleGroup {
  const lower = exerciseName.toLowerCase();
  if (/bench|chest|fly|flye|pec|pushup/.test(lower)) return 'chest';
  if (/row|lat|pulldown|pullup|deadlift|back/.test(lower)) return 'back';
  if (/shoulder|lateral|raise|overhead|ohp|military|delt/.test(lower)) return 'shoulders';
  if (/squat|lunge|leg|calf|hamstring|quad|glute|hip/.test(lower)) return 'legs';
  if (/curl|bicep|tricep|extension|dip|skull|hammer/.test(lower)) return 'arms';
  if (/crunch|plank|ab|sit/.test(lower)) return 'core';
  // Fallback to split if it maps to a valid muscle group
  if (split !== 'other' && VALID_MUSCLE_GROUPS.includes(split as MuscleGroup)) {
    return split as MuscleGroup;
  }
  return 'core';
}

// ─── Export Functions ────────────────────────────────────────────────────────

/**
 * Convert an array of workout sessions (with exercises/sets) to a CSV string.
 * Each set becomes one row.
 */
export function exportWorkoutsCSV(workouts: WorkoutSessionWithSets[]): string {
  const rows: CSVExportRow[] = [];

  for (const session of workouts) {
    for (const group of session.exercises) {
      for (const set of group.sets) {
        rows.push({
          Date: session.date,
          Split: session.split || 'other',
          Exercise: group.exercise.name,
          Set: set.set_number,
          Reps: set.reps != null ? String(set.reps) : '',
          'Weight (kg)': set.weight != null ? String(set.weight) : '',
          'Is PR': set.is_pr ? 'Yes' : 'No',
          Notes: set.notes || '',
        });
      }
    }
  }

  return Papa.unparse(rows, {
    quotes: true,
    header: true,
  });
}

// ─── Import Functions ────────────────────────────────────────────────────────

/**
 * Header normalization map: maps various possible CSV header names to our
 * canonical internal keys.
 */
const HEADER_MAP: Record<string, string> = {
  date: 'date',
  workout_date: 'date',
  'workout date': 'date',
  type: 'split',
  split: 'split',
  'workout split': 'split',
  'workout_split': 'split',
  exercise: 'exercise',
  exercise_name: 'exercise',
  'exercise name': 'exercise',
  set: 'set',
  set_number: 'set',
  'set number': 'set',
  sets: 'set',
  reps: 'reps',
  rep: 'reps',
  repetitions: 'reps',
  weight: 'weight',
  'weight (kg)': 'weight',
  'weight_kg': 'weight',
  'weight(kg)': 'weight',
  'is pr': 'is_pr',
  is_pr: 'is_pr',
  pr: 'is_pr',
  notes: 'notes',
  note: 'notes',
  comment: 'notes',
  comments: 'notes',
};

function normalizeHeader(header: string): string {
  const lower = header.toLowerCase().trim();
  return HEADER_MAP[lower] || lower;
}

/**
 * Parse a workout CSV string back into structured session data.
 * Groups rows by date to create sessions.
 */
export function parseWorkoutCSV(csvText: string): {
  sessions: ParsedCSVSession[];
  errors: string[];
} {
  const errors: string[] = [];

  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header: string) => normalizeHeader(header),
  });

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      errors.push(`Row ${err.row}: ${err.message}`);
    }
  }

  // Group rows by date
  const sessionMap = new Map<
    string,
    {
      date: string;
      split: Split;
      exerciseMap: Map<string, ParsedCSVExercise>;
    }
  >();

  for (let i = 0; i < result.data.length; i++) {
    const row = result.data[i];
    const rowNum = i + 2; // +2 because of 0-index + header row

    const date = row['date'];
    if (!date) {
      errors.push(`Row ${rowNum}: Missing date`);
      continue;
    }

    const exerciseName = row['exercise'];
    if (!exerciseName) {
      errors.push(`Row ${rowNum}: Missing exercise name`);
      continue;
    }

    // Normalize date to YYYY-MM-DD
    let normalizedDate: string;
    try {
      const parsed = new Date(date);
      if (isNaN(parsed.getTime())) {
        errors.push(`Row ${rowNum}: Invalid date "${date}"`);
        continue;
      }
      normalizedDate = parsed.toISOString().split('T')[0];
    } catch {
      errors.push(`Row ${rowNum}: Invalid date "${date}"`);
      continue;
    }

    const split = normalizeSplit(row['split'] || 'other');

    if (!sessionMap.has(normalizedDate)) {
      sessionMap.set(normalizedDate, {
        date: normalizedDate,
        split,
        exerciseMap: new Map(),
      });
    }

    const session = sessionMap.get(normalizedDate)!;
    const exerciseKey = exerciseName.toLowerCase().trim();

    if (!session.exerciseMap.has(exerciseKey)) {
      session.exerciseMap.set(exerciseKey, {
        name: exerciseName.trim(),
        muscle_group: inferMuscleGroup(exerciseName, split),
        is_unilateral: /each|per side|single/i.test(exerciseName),
        sets: [],
      });
    }

    const exercise = session.exerciseMap.get(exerciseKey)!;

    const setNumber = parseInt(row['set'] || '') || exercise.sets.length + 1;
    const reps = row['reps'] ? parseInt(row['reps']) : null;
    const weight = row['weight'] ? parseFloat(row['weight']) : null;
    const isPR =
      row['is_pr']?.toLowerCase() === 'yes' ||
      row['is_pr']?.toLowerCase() === 'true' ||
      row['is_pr'] === '1';

    exercise.sets.push({
      set_number: setNumber,
      reps: reps != null && !isNaN(reps) ? reps : null,
      weight: weight != null && !isNaN(weight) ? weight : null,
      is_pr: isPR,
      is_failure: false,
      notes: row['notes'] || null,
    });
  }

  const sessions: ParsedCSVSession[] = [];
  const sessionEntries = Array.from(sessionMap.values());
  for (const session of sessionEntries) {
    sessions.push({
      date: session.date,
      split: session.split,
      exercises: Array.from(session.exerciseMap.values()),
    });
  }

  // Sort sessions by date ascending
  sessions.sort((a, b) => a.date.localeCompare(b.date));

  return { sessions, errors };
}

// ─── Renpho Import ───────────────────────────────────────────────────────────

/**
 * Renpho header normalization map.
 */
const RENPHO_HEADER_MAP: Record<string, string> = {
  'time of measurement': 'time',
  'time': 'time',
  'date': 'time',
  'weight': 'weight',
  'weight(kg)': 'weight',
  'weight (kg)': 'weight',
  'body fat %': 'body_fat',
  'body fat(%)': 'body_fat',
  'body fat': 'body_fat',
  'bodyfat': 'body_fat',
  'bmi': 'bmi',
  'muscle mass': 'muscle_mass',
  'muscle mass(kg)': 'muscle_mass',
  'muscle mass (kg)': 'muscle_mass',
  'body water %': 'body_water',
  'body water': 'body_water',
  'body water(%)': 'body_water',
  'skeletal muscle %': 'skeletal_muscle',
  'skeletal muscle(%)': 'skeletal_muscle',
  'skeletal muscle': 'skeletal_muscle',
  'bone mass': 'bone_mass',
  'bone mass(kg)': 'bone_mass',
  'bone mass (kg)': 'bone_mass',
  'protein': 'protein',
  'protein(%)': 'protein',
  'protein %': 'protein',
  'bmr': 'bmr',
  'metabolic age': 'metabolic_age',
  'visceral fat': 'visceral_fat',
  'subcutaneous fat %': 'subcutaneous_fat',
  'subcutaneous fat': 'subcutaneous_fat',
  'subcutaneous fat(%)': 'subcutaneous_fat',
};

const RENPHO_UNITS: Record<string, string> = {
  weight: 'kg',
  body_fat: '%',
  bmi: '',
  muscle_mass: 'kg',
  body_water: '%',
  skeletal_muscle: '%',
  bone_mass: 'kg',
  protein: '%',
  bmr: 'kcal',
  metabolic_age: 'years',
  visceral_fat: '',
  subcutaneous_fat: '%',
};

function normalizeRenphoHeader(header: string): string {
  const lower = header.toLowerCase().trim();
  return RENPHO_HEADER_MAP[lower] || lower;
}

/**
 * Parse a Renpho scale CSV export into an array of health metrics.
 */
export function parseRenphoCSV(csvText: string): {
  metrics: ParsedRenphoMetric[];
  errors: string[];
} {
  const errors: string[] = [];

  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header: string) => normalizeRenphoHeader(header),
  });

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      errors.push(`Row ${err.row}: ${err.message}`);
    }
  }

  const metrics: ParsedRenphoMetric[] = [];

  for (let i = 0; i < result.data.length; i++) {
    const row = result.data[i];
    const rowNum = i + 2;

    const timeStr = row['time'];
    if (!timeStr) {
      errors.push(`Row ${rowNum}: Missing time of measurement`);
      continue;
    }

    let normalizedDate: string;
    try {
      const parsed = new Date(timeStr);
      if (isNaN(parsed.getTime())) {
        errors.push(`Row ${rowNum}: Invalid date "${timeStr}"`);
        continue;
      }
      normalizedDate = parsed.toISOString().split('T')[0];
    } catch {
      errors.push(`Row ${rowNum}: Invalid date "${timeStr}"`);
      continue;
    }

    // Extract all numeric metric columns
    for (const [key, rawValue] of Object.entries(row)) {
      if (key === 'time') continue;

      const value = parseFloat(rawValue);
      if (isNaN(value) || value === 0) continue;

      // Only include known metric types
      const unit = RENPHO_UNITS[key];
      if (unit === undefined) continue;

      metrics.push({
        date: normalizedDate,
        metric_type: key,
        value,
        unit,
      });
    }
  }

  return { metrics, errors };
}
