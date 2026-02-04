import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const weeks = parseInt(searchParams.get('weeks') || '12');

    const supabase = createServerClient();

    // Calculate start date
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - weeks * 7);
    const startDateStr = startDate.toISOString().split('T')[0];

    // Fetch all workout sessions in the date range
    const { data: sessions, error: sessionsError } = await supabase
      .from('workout_sessions')
      .select('id, date')
      .eq('user_id', userId)
      .gte('date', startDateStr)
      .order('date', { ascending: true });

    if (sessionsError) {
      console.error('Error fetching sessions:', sessionsError);
      return NextResponse.json(
        { error: 'Failed to fetch volume data' },
        { status: 500 }
      );
    }

    if (!sessions || sessions.length === 0) {
      return NextResponse.json([]);
    }

    const sessionIds = sessions.map((s) => s.id);

    // Fetch all sets for these sessions with exercise info
    const { data: sets, error: setsError } = await supabase
      .from('workout_sets')
      .select('session_id, reps, weight, exercises(muscle_group)')
      .in('session_id', sessionIds);

    if (setsError) {
      console.error('Error fetching sets:', setsError);
      return NextResponse.json(
        { error: 'Failed to fetch volume data' },
        { status: 500 }
      );
    }

    // Create a map of session_id -> date
    const sessionDateMap: Record<string, string> = {};
    for (const session of sessions) {
      sessionDateMap[session.id] = session.date;
    }

    // Build weekly volume by muscle group
    const weeklyData: Record<
      string,
      { chest: number; back: number; shoulders: number; legs: number; arms: number; core: number }
    > = {};

    for (const set of sets || []) {
      const sessionDate = sessionDateMap[set.session_id];
      if (!sessionDate) continue;

      // Calculate which week this belongs to (ISO week start Monday)
      const date = new Date(sessionDate);
      const dayOfWeek = date.getDay();
      const monday = new Date(date);
      monday.setDate(date.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      const weekKey = monday.toISOString().split('T')[0];

      if (!weeklyData[weekKey]) {
        weeklyData[weekKey] = { chest: 0, back: 0, shoulders: 0, legs: 0, arms: 0, core: 0 };
      }

      const volume = (set.reps || 0) * (set.weight || 0);
      const exercise = set.exercises as unknown as { muscle_group: string } | null;
      const muscleGroup = exercise?.muscle_group || 'core';

      if (muscleGroup in weeklyData[weekKey]) {
        weeklyData[weekKey][muscleGroup as keyof typeof weeklyData[typeof weekKey]] += volume;
      }
    }

    // Convert to sorted array
    const result = Object.entries(weeklyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, volumes]) => ({
        week,
        chest: Math.round(volumes.chest),
        back: Math.round(volumes.back),
        shoulders: Math.round(volumes.shoulders),
        legs: Math.round(volumes.legs),
        arms: Math.round(volumes.arms),
        core: Math.round(volumes.core),
      }));

    return NextResponse.json(result);
  } catch (error) {
    console.error('Volume analytics error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
