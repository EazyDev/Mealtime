import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { calculateEstimated1RM } from '@/lib/calculations';

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const exerciseId = searchParams.get('exercise_id');

    const supabase = createServerClient();

    // Build exercise query
    let exerciseQuery = supabase
      .from('exercises')
      .select('id, name')
      .eq('user_id', userId);

    if (exerciseId) {
      exerciseQuery = exerciseQuery.eq('id', exerciseId);
    }

    const { data: exercises, error: exercisesError } = await exerciseQuery;

    if (exercisesError) {
      console.error('Error fetching exercises:', exercisesError);
      return NextResponse.json(
        { error: 'Failed to fetch exercise data' },
        { status: 500 }
      );
    }

    if (!exercises || exercises.length === 0) {
      return NextResponse.json([]);
    }

    // For each exercise, get all sets ordered by date
    const result = await Promise.all(
      exercises.map(async (exercise) => {
        const { data: sets } = await supabase
          .from('workout_sets')
          .select('reps, weight, workout_sessions(date)')
          .eq('exercise_id', exercise.id)
          .not('reps', 'is', null)
          .not('weight', 'is', null)
          .order('created_at', { ascending: true });

        const data = (sets || [])
          .filter((set) => set.reps && set.weight && set.reps > 0 && set.weight > 0)
          .map((set) => {
            const session = set.workout_sessions as unknown as { date: string } | null;
            const reps = set.reps!;
            const weight = set.weight!;
            return {
              date: session?.date || '',
              estimated_1rm: calculateEstimated1RM(weight, reps),
              weight,
              reps,
            };
          })
          .filter((d) => d.date !== '')
          .sort((a, b) => a.date.localeCompare(b.date));

        return {
          exercise_id: exercise.id,
          exercise_name: exercise.name,
          data,
        };
      })
    );

    // Filter out exercises with no data
    const filteredResult = result.filter((r) => r.data.length > 0);

    return NextResponse.json(filteredResult);
  } catch (error) {
    console.error('Progress analytics error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
