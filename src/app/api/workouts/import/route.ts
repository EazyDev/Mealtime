import { NextRequest, NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { parseWorkoutCSV } from '@/lib/csv';
import { normalizeExerciseName } from '@/lib/utils';
import { calculateEstimated1RM } from '@/lib/calculations';

export async function POST(req: NextRequest) {
  try {
    // ── Auth ─────────────────────────────────────────────────────────────
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ── Parse multipart form data ────────────────────────────────────────
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (!file.name.endsWith('.csv')) {
      return NextResponse.json(
        { error: 'File must be a CSV' },
        { status: 400 }
      );
    }

    const csvText = await file.text();
    if (!csvText.trim()) {
      return NextResponse.json(
        { error: 'File is empty' },
        { status: 400 }
      );
    }

    // ── Parse CSV ────────────────────────────────────────────────────────
    const { sessions, errors } = parseWorkoutCSV(csvText);

    if (sessions.length === 0) {
      return NextResponse.json(
        {
          error: 'No valid workout sessions found in CSV',
          errors,
          imported: 0,
        },
        { status: 400 }
      );
    }

    const supabase = createServerClient();
    let importedCount = 0;

    // ── Fetch existing exercises for this user ───────────────────────────
    const { data: existingExercises } = await supabase
      .from('exercises')
      .select('id, name, normalized_name')
      .eq('user_id', userId);

    const exerciseCache = new Map<string, string>(); // normalized_name -> id
    for (const ex of existingExercises || []) {
      exerciseCache.set(ex.normalized_name, ex.id);
    }

    // ── Fetch existing PRs for comparison ────────────────────────────────
    const { data: existingPRs } = await supabase
      .from('personal_records')
      .select('exercise_id, record_type, value')
      .eq('user_id', userId);

    const prMap = new Map<string, number>(); // `${exercise_id}_${record_type}` -> value
    for (const pr of existingPRs || []) {
      const key = `${pr.exercise_id}_${pr.record_type}`;
      const current = prMap.get(key) || 0;
      if (pr.value > current) {
        prMap.set(key, pr.value);
      }
    }

    // ── Process each session ─────────────────────────────────────────────
    for (const session of sessions) {
      try {
        // Create workout session
        const { data: newSession, error: sessionError } = await supabase
          .from('workout_sessions')
          .insert({
            user_id: userId,
            date: session.date,
            split: session.split,
            raw_input: null,
            notes: 'Imported from CSV',
          })
          .select('id')
          .single();

        if (sessionError || !newSession) {
          errors.push(
            `Failed to create session for ${session.date}: ${sessionError?.message || 'Unknown error'}`
          );
          continue;
        }

        // Process each exercise in the session
        for (const exercise of session.exercises) {
          // Find or create exercise
          const normalized = normalizeExerciseName(exercise.name);
          let exerciseId: string | undefined = exerciseCache.get(normalized);

          if (!exerciseId) {
            const { data: newExercise, error: exerciseError } = await supabase
              .from('exercises')
              .insert({
                user_id: userId,
                name: exercise.name,
                normalized_name: normalized,
                muscle_group: exercise.muscle_group,
                is_unilateral: exercise.is_unilateral,
                last_used_at: session.date,
              })
              .select('id')
              .single();

            if (exerciseError || !newExercise) {
              errors.push(
                `Failed to create exercise "${exercise.name}": ${exerciseError?.message || 'Unknown error'}`
              );
              continue;
            }

            exerciseId = newExercise.id as string;
            exerciseCache.set(normalized, exerciseId);
          } else {
            // Update last_used_at
            await supabase
              .from('exercises')
              .update({ last_used_at: session.date })
              .eq('id', exerciseId);
          }

          // Insert sets
          const setsToInsert = exercise.sets.map((set) => ({
            session_id: newSession.id,
            exercise_id: exerciseId!,
            set_number: set.set_number,
            reps: set.reps,
            weight: set.weight,
            is_failure: set.is_failure,
            is_pr: false, // Will be updated below after PR check
            notes: set.notes,
          }));

          const { data: insertedSets, error: setsError } = await supabase
            .from('workout_sets')
            .insert(setsToInsert)
            .select('id, reps, weight');

          if (setsError) {
            errors.push(
              `Failed to insert sets for "${exercise.name}" on ${session.date}: ${setsError.message}`
            );
            continue;
          }

          // ── Check for PRs ──────────────────────────────────────────────
          if (insertedSets) {
            for (const set of insertedSets) {
              if (set.weight == null || set.reps == null) continue;

              // Check weight PR
              const weightKey = `${exerciseId}_weight`;
              const currentWeightPR = prMap.get(weightKey) || 0;
              if (set.weight > currentWeightPR) {
                prMap.set(weightKey, set.weight);
                await supabase.from('personal_records').insert({
                  user_id: userId,
                  exercise_id: exerciseId,
                  record_type: 'weight',
                  value: set.weight,
                  achieved_at: session.date,
                  set_id: set.id,
                });
                // Mark the set as PR
                await supabase
                  .from('workout_sets')
                  .update({ is_pr: true })
                  .eq('id', set.id);
              }

              // Check estimated 1RM PR
              const estimated1RM = calculateEstimated1RM(set.weight, set.reps);
              const e1rmKey = `${exerciseId}_estimated_1rm`;
              const currentE1rmPR = prMap.get(e1rmKey) || 0;
              if (estimated1RM > currentE1rmPR) {
                prMap.set(e1rmKey, estimated1RM);
                await supabase.from('personal_records').insert({
                  user_id: userId,
                  exercise_id: exerciseId,
                  record_type: 'estimated_1rm',
                  value: estimated1RM,
                  achieved_at: session.date,
                  set_id: set.id,
                });
              }
            }
          }
        }

        importedCount++;
      } catch (sessionErr) {
        errors.push(
          `Error processing session ${session.date}: ${sessionErr instanceof Error ? sessionErr.message : 'Unknown error'}`
        );
      }
    }

    return NextResponse.json({
      imported: importedCount,
      total: sessions.length,
      errors: errors.slice(0, 50), // Cap error list to avoid huge responses
    });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
