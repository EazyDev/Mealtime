import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { normalizeExerciseName } from '@/lib/utils';
import { calculateEstimated1RM } from '@/lib/calculations';

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { date, split, raw_input, exercises } = body;

    const supabase = createServerClient();

    // Create workout session
    const { data: session, error: sessionError } = await supabase
      .from('workout_sessions')
      .insert({
        user_id: userId,
        date,
        split,
        raw_input,
      })
      .select('id')
      .single();

    if (sessionError || !session) {
      console.error('Error creating workout session:', sessionError);
      return NextResponse.json(
        { error: 'Failed to create workout session' },
        { status: 500 }
      );
    }

    const sessionId = session.id;

    // Process each exercise
    for (const exercise of exercises) {
      const normalizedName = normalizeExerciseName(exercise.name);

      // Find or create exercise
      let exerciseId: string;

      const { data: existingExercise } = await supabase
        .from('exercises')
        .select('id')
        .eq('user_id', userId)
        .eq('normalized_name', normalizedName)
        .single();

      if (existingExercise) {
        exerciseId = existingExercise.id;

        // Update last_used_at
        await supabase
          .from('exercises')
          .update({ last_used_at: new Date().toISOString() })
          .eq('id', exerciseId);
      } else {
        const { data: newExercise, error: exerciseError } = await supabase
          .from('exercises')
          .insert({
            user_id: userId,
            name: exercise.name,
            normalized_name: normalizedName,
            muscle_group: exercise.muscle_group,
            is_unilateral: exercise.is_unilateral || false,
            last_used_at: new Date().toISOString(),
          })
          .select('id')
          .single();

        if (exerciseError || !newExercise) {
          console.error('Error creating exercise:', exerciseError);
          continue;
        }

        exerciseId = newExercise.id;
      }

      // Create workout sets
      for (let i = 0; i < exercise.sets.length; i++) {
        const set = exercise.sets[i];

        const { data: createdSet, error: setError } = await supabase
          .from('workout_sets')
          .insert({
            session_id: sessionId,
            exercise_id: exerciseId,
            set_number: i + 1,
            reps: set.reps,
            weight: set.weight,
            is_failure: set.is_failure || false,
            is_pr: false,
          })
          .select('id')
          .single();

        if (setError || !createdSet) {
          console.error('Error creating workout set:', setError);
          continue;
        }

        // Check for PRs
        if (set.reps && set.weight && set.reps > 0 && set.weight > 0) {
          const estimated1rm = calculateEstimated1RM(set.weight, set.reps);

          // Check if this is a new estimated 1RM PR
          const { data: existingPR } = await supabase
            .from('personal_records')
            .select('id, value')
            .eq('user_id', userId)
            .eq('exercise_id', exerciseId)
            .eq('record_type', 'estimated_1rm')
            .order('value', { ascending: false })
            .limit(1)
            .single();

          if (!existingPR || estimated1rm > existingPR.value) {
            await supabase.from('personal_records').insert({
              user_id: userId,
              exercise_id: exerciseId,
              record_type: 'estimated_1rm',
              value: estimated1rm,
              achieved_at: date,
              set_id: createdSet.id,
            });

            // Mark the set as a PR
            await supabase
              .from('workout_sets')
              .update({ is_pr: true })
              .eq('id', createdSet.id);
          }

          // Check for weight PR
          const { data: existingWeightPR } = await supabase
            .from('personal_records')
            .select('id, value')
            .eq('user_id', userId)
            .eq('exercise_id', exerciseId)
            .eq('record_type', 'weight')
            .order('value', { ascending: false })
            .limit(1)
            .single();

          if (!existingWeightPR || set.weight > existingWeightPR.value) {
            await supabase.from('personal_records').insert({
              user_id: userId,
              exercise_id: exerciseId,
              record_type: 'weight',
              value: set.weight,
              achieved_at: date,
              set_id: createdSet.id,
            });
          }

          // Check for reps PR at same or higher weight
          const { data: existingRepsPR } = await supabase
            .from('personal_records')
            .select('id, value')
            .eq('user_id', userId)
            .eq('exercise_id', exerciseId)
            .eq('record_type', 'reps')
            .order('value', { ascending: false })
            .limit(1)
            .single();

          if (!existingRepsPR || set.reps > existingRepsPR.value) {
            await supabase.from('personal_records').insert({
              user_id: userId,
              exercise_id: exerciseId,
              record_type: 'reps',
              value: set.reps,
              achieved_at: date,
              set_id: createdSet.id,
            });
          }
        }
      }
    }

    return NextResponse.json({ id: sessionId, success: true });
  } catch (error) {
    console.error('Create workout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const supabase = createServerClient();

    let query = supabase
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (from) {
      query = query.gte('date', from);
    }
    if (to) {
      query = query.lte('date', to);
    }

    const { data: sessions, error: sessionsError } = await query;

    if (sessionsError) {
      console.error('Error fetching workout sessions:', sessionsError);
      return NextResponse.json(
        { error: 'Failed to fetch workout sessions' },
        { status: 500 }
      );
    }

    // For each session, fetch sets with exercise info
    const sessionsWithSets = await Promise.all(
      (sessions || []).map(async (session) => {
        const { data: sets } = await supabase
          .from('workout_sets')
          .select('*, exercises(*)')
          .eq('session_id', session.id)
          .order('set_number', { ascending: true });

        // Group sets by exercise
        const exerciseGroups: Record<string, { exercise: unknown; sets: unknown[] }> = {};
        for (const set of sets || []) {
          const exerciseId = set.exercise_id;
          if (!exerciseGroups[exerciseId]) {
            exerciseGroups[exerciseId] = {
              exercise: set.exercises,
              sets: [],
            };
          }
          const { exercises: _exercises, ...setData } = set; void _exercises;
          exerciseGroups[exerciseId].sets.push(setData);
        }

        return {
          ...session,
          exercises: Object.values(exerciseGroups),
        };
      })
    );

    return NextResponse.json(sessionsWithSets);
  } catch (error) {
    console.error('Fetch workouts error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
