import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { normalizeExerciseName } from '@/lib/utils';

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q');

    const supabase = createServerClient();

    let query = supabase
      .from('exercises')
      .select('*')
      .eq('user_id', userId)
      .order('last_used_at', { ascending: false, nullsFirst: false });

    if (q) {
      const normalizedSearch = normalizeExerciseName(q);
      query = query.ilike('normalized_name', `%${normalizedSearch}%`);
    }

    const { data: exercises, error } = await query;

    if (error) {
      console.error('Error fetching exercises:', error);
      return NextResponse.json(
        { error: 'Failed to fetch exercises' },
        { status: 500 }
      );
    }

    return NextResponse.json(exercises);
  } catch (error) {
    console.error('Fetch exercises error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, muscle_group, is_unilateral } = body;

    if (!name || typeof name !== 'string') {
      return NextResponse.json(
        { error: 'Exercise name is required' },
        { status: 400 }
      );
    }

    const normalizedName = normalizeExerciseName(name);
    const supabase = createServerClient();

    // Check if exercise already exists
    const { data: existing } = await supabase
      .from('exercises')
      .select('id')
      .eq('user_id', userId)
      .eq('normalized_name', normalizedName)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: 'Exercise already exists' },
        { status: 409 }
      );
    }

    const { data: exercise, error } = await supabase
      .from('exercises')
      .insert({
        user_id: userId,
        name,
        normalized_name: normalizedName,
        muscle_group: muscle_group || null,
        is_unilateral: is_unilateral || false,
      })
      .select('*')
      .single();

    if (error) {
      console.error('Error creating exercise:', error);
      return NextResponse.json(
        { error: 'Failed to create exercise' },
        { status: 500 }
      );
    }

    return NextResponse.json(exercise, { status: 201 });
  } catch (error) {
    console.error('Create exercise error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
