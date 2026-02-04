export interface User {
  id: string;
  pin_hash: string;
  created_at: string;
  settings: UserSettings;
}

export interface UserSettings {
  default_unit?: 'kg' | 'lbs';
  dark_mode?: boolean;
  target_weight?: number;
  target_body_fat?: number;
}

export interface Exercise {
  id: string;
  user_id: string;
  name: string;
  normalized_name: string;
  muscle_group: MuscleGroup | null;
  is_unilateral: boolean;
  created_at: string;
  last_used_at: string | null;
}

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core';
export type Split = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'other';

export interface WorkoutSession {
  id: string;
  user_id: string;
  date: string;
  split: Split | null;
  raw_input: string | null;
  notes: string | null;
  created_at: string;
}

export interface WorkoutSet {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight: number | null;
  is_failure: boolean;
  is_pr: boolean;
  notes: string | null;
  created_at: string;
}

export interface SupplementLog {
  id: string;
  user_id: string;
  date: string;
  supplement_name: string;
  dosage: string | null;
  time_of_day: 'morning' | 'afternoon' | 'evening' | 'night' | null;
  photo_url: string | null;
  created_at: string;
}

export interface HealthMetric {
  id: string;
  user_id: string;
  date: string;
  source: 'whoop' | 'apple_health' | 'renpho' | 'manual';
  metric_type: string;
  value: number;
  unit: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface CardioSession {
  id: string;
  user_id: string;
  date: string;
  activity_type: string | null;
  duration_minutes: number | null;
  avg_heart_rate: number | null;
  max_heart_rate: number | null;
  calories: number | null;
  strain_score: number | null;
  heart_rate_zones: Record<string, number> | null;
  source: string;
  created_at: string;
}

export interface PersonalRecord {
  id: string;
  user_id: string;
  exercise_id: string;
  record_type: 'weight' | 'reps' | 'estimated_1rm' | 'volume';
  value: number;
  achieved_at: string;
  set_id: string | null;
  created_at: string;
}

// Extended types with joins
export interface WorkoutSessionWithSets extends WorkoutSession {
  exercises: WorkoutExerciseGroup[];
}

export interface WorkoutExerciseGroup {
  exercise: Exercise;
  sets: WorkoutSet[];
}

export interface PersonalRecordWithExercise extends PersonalRecord {
  exercise: Exercise;
}

// API types
export interface ParsedWorkout {
  date: string;
  split: Split;
  exercises: ParsedExercise[];
}

export interface ParsedExercise {
  name: string;
  muscle_group: MuscleGroup;
  is_unilateral: boolean;
  sets: ParsedSet[];
}

export interface ParsedSet {
  reps: number | null;
  weight: number | null;
  is_failure: boolean;
}

export interface DashboardSummary {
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
