import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { exportWorkoutsCSV } from '@/lib/csv';
import type { WorkoutSessionWithSets, WorkoutExerciseGroup } from '@/types/database';

export async function GET() {
  try {
    // ── Auth ─────────────────────────────────────────────────────────────
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // ── Fetch all workout sessions ───────────────────────────────────────
    const { data: sessions, error: sessionsError } = await supabase
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (sessionsError) {
      return NextResponse.json(
        { error: 'Failed to fetch workouts' },
        { status: 500 }
      );
    }

    if (!sessions || sessions.length === 0) {
      // Return empty CSV with headers only
      const csv = exportWorkoutsCSV([]);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="workouts-${new Date().toISOString().split('T')[0]}.csv"`,
        },
      });
    }

    // ── Fetch sets for all sessions ──────────────────────────────────────
    const sessionIds = sessions.map((s) => s.id);
    const { data: sets, error: setsError } = await supabase
      .from('workout_sets')
      .select('*')
      .in('session_id', sessionIds)
      .order('set_number', { ascending: true });

    if (setsError) {
      return NextResponse.json(
        { error: 'Failed to fetch sets' },
        { status: 500 }
      );
    }

    // ── Fetch exercises for the sets ─────────────────────────────────────
    const exerciseIds = Array.from(
      new Set((sets || []).map((s) => s.exercise_id))
    );
    const { data: exercises, error: exercisesError } = await supabase
      .from('exercises')
      .select('*')
      .in('id', exerciseIds.length > 0 ? exerciseIds : ['__none__']);

    if (exercisesError) {
      return NextResponse.json(
        { error: 'Failed to fetch exercises' },
        { status: 500 }
      );
    }

    const exerciseMap = new Map(
      (exercises || []).map((e) => [e.id, e])
    );

    // ── Build WorkoutSessionWithSets structure ───────────────────────────
    const workoutsWithSets: WorkoutSessionWithSets[] = sessions.map(
      (session) => {
        const sessionSets = (sets || []).filter(
          (s) => s.session_id === session.id
        );

        // Group sets by exercise
        const exerciseGroupMap = new Map<string, WorkoutExerciseGroup>();
        for (const set of sessionSets) {
          const exercise = exerciseMap.get(set.exercise_id);
          if (!exercise) continue;

          if (!exerciseGroupMap.has(set.exercise_id)) {
            exerciseGroupMap.set(set.exercise_id, {
              exercise,
              sets: [],
            });
          }
          exerciseGroupMap.get(set.exercise_id)!.sets.push(set);
        }

        return {
          ...session,
          exercises: Array.from(exerciseGroupMap.values()),
        };
      }
    );

    // ── Generate CSV ─────────────────────────────────────────────────────
    const csv = exportWorkoutsCSV(workoutsWithSets);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="workouts-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
