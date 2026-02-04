import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    const supabase = createServerClient();

    // Fetch the workout session
    const { data: session, error: sessionError } = await supabase
      .from('workout_sessions')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session) {
      return NextResponse.json(
        { error: 'Workout session not found' },
        { status: 404 }
      );
    }

    // Fetch sets with exercise info
    const { data: sets } = await supabase
      .from('workout_sets')
      .select('*, exercises(*)')
      .eq('session_id', id)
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

    return NextResponse.json({
      ...session,
      exercises: Object.values(exerciseGroups),
    });
  } catch (error) {
    console.error('Fetch workout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    const body = await request.json();
    const { date, split, notes } = body;

    const supabase = createServerClient();

    // Verify ownership
    const { data: existing } = await supabase
      .from('workout_sessions')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: 'Workout session not found' },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (date !== undefined) updateData.date = date;
    if (split !== undefined) updateData.split = split;
    if (notes !== undefined) updateData.notes = notes;

    const { data: updated, error: updateError } = await supabase
      .from('workout_sessions')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (updateError) {
      console.error('Error updating workout session:', updateError);
      return NextResponse.json(
        { error: 'Failed to update workout session' },
        { status: 500 }
      );
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Update workout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    const supabase = createServerClient();

    // Verify ownership
    const { data: existing } = await supabase
      .from('workout_sessions')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: 'Workout session not found' },
        { status: 404 }
      );
    }

    // Delete workout sets first (cascade)
    await supabase
      .from('workout_sets')
      .delete()
      .eq('session_id', id);

    // Delete the session
    const { error: deleteError } = await supabase
      .from('workout_sessions')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting workout session:', deleteError);
      return NextResponse.json(
        { error: 'Failed to delete workout session' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete workout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
