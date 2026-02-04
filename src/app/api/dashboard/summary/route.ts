import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';
import { calculateStreak } from '@/lib/calculations';
import type { DashboardSummary } from '@/types/database';

export async function GET() {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    // Calculate date boundaries
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

    // Start of this week (Monday)
    const dayOfWeek = now.getDay();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];

    // Start of previous week
    const startOfPrevWeek = new Date(startOfWeek);
    startOfPrevWeek.setDate(startOfPrevWeek.getDate() - 7);
    const startOfPrevWeekStr = startOfPrevWeek.toISOString().split('T')[0];

    // Run all queries in parallel
    const [
      latestWeightResult,
      weekAgoWeightResult,
      latestBodyFatResult,
      thisWeekVolumeResult,
      prevWeekVolumeResult,
      latestRecoveryResult,
      latestPRResult,
      totalWorkoutsResult,
      workoutDatesResult,
    ] = await Promise.all([
      // Latest weight
      supabase
        .from('health_metrics')
        .select('value')
        .eq('user_id', userId)
        .eq('metric_type', 'weight')
        .order('date', { ascending: false })
        .limit(1)
        .single(),

      // Weight 7 days ago
      supabase
        .from('health_metrics')
        .select('value')
        .eq('user_id', userId)
        .eq('metric_type', 'weight')
        .lte('date', sevenDaysAgoStr)
        .order('date', { ascending: false })
        .limit(1)
        .single(),

      // Latest body fat
      supabase
        .from('health_metrics')
        .select('value')
        .eq('user_id', userId)
        .eq('metric_type', 'body_fat')
        .order('date', { ascending: false })
        .limit(1)
        .single(),

      // This week's sessions for volume calculation
      supabase
        .from('workout_sessions')
        .select('id')
        .eq('user_id', userId)
        .gte('date', startOfWeekStr)
        .lte('date', today),

      // Previous week's sessions for volume calculation
      supabase
        .from('workout_sessions')
        .select('id')
        .eq('user_id', userId)
        .gte('date', startOfPrevWeekStr)
        .lt('date', startOfWeekStr),

      // Latest recovery score from Whoop
      supabase
        .from('health_metrics')
        .select('value')
        .eq('user_id', userId)
        .eq('metric_type', 'recovery')
        .eq('source', 'whoop')
        .order('date', { ascending: false })
        .limit(1)
        .single(),

      // Most recent PR
      supabase
        .from('personal_records')
        .select('achieved_at')
        .eq('user_id', userId)
        .order('achieved_at', { ascending: false })
        .limit(1)
        .single(),

      // Total workout count
      supabase
        .from('workout_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),

      // Workout dates for streak calculation
      supabase
        .from('workout_sessions')
        .select('date')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .limit(90),
    ]);

    // Calculate this week's volume
    let weeklyVolume = 0;
    if (thisWeekVolumeResult.data && thisWeekVolumeResult.data.length > 0) {
      const sessionIds = thisWeekVolumeResult.data.map((s) => s.id);
      const { data: thisWeekSets } = await supabase
        .from('workout_sets')
        .select('reps, weight')
        .in('session_id', sessionIds);

      if (thisWeekSets) {
        weeklyVolume = thisWeekSets.reduce((total, set) => {
          return total + ((set.reps || 0) * (set.weight || 0));
        }, 0);
      }
    }

    // Calculate previous week's volume
    let previousWeeklyVolume = 0;
    if (prevWeekVolumeResult.data && prevWeekVolumeResult.data.length > 0) {
      const sessionIds = prevWeekVolumeResult.data.map((s) => s.id);
      const { data: prevWeekSets } = await supabase
        .from('workout_sets')
        .select('reps, weight')
        .in('session_id', sessionIds);

      if (prevWeekSets) {
        previousWeeklyVolume = prevWeekSets.reduce((total, set) => {
          return total + ((set.reps || 0) * (set.weight || 0));
        }, 0);
      }
    }

    // Calculate weight trend
    const currentWeight = latestWeightResult.data?.value ?? null;
    const weekAgoWeight = weekAgoWeightResult.data?.value ?? null;
    const weightTrend =
      currentWeight !== null && weekAgoWeight !== null
        ? Math.round((currentWeight - weekAgoWeight) * 100) / 100
        : null;

    // Calculate days since PR
    let daysSincePR: number | null = null;
    if (latestPRResult.data?.achieved_at) {
      const prDate = new Date(latestPRResult.data.achieved_at);
      daysSincePR = Math.floor(
        (now.getTime() - prDate.getTime()) / (1000 * 60 * 60 * 24)
      );
    }

    // Calculate streak
    const workoutDates = (workoutDatesResult.data || []).map((d) => d.date);
    const currentStreak = calculateStreak(workoutDates);

    const summary: DashboardSummary = {
      current_weight: currentWeight,
      weight_trend: weightTrend,
      body_fat: latestBodyFatResult.data?.value ?? null,
      body_fat_trend: null,
      weekly_volume: weeklyVolume,
      previous_weekly_volume: previousWeeklyVolume,
      recovery_score: latestRecoveryResult.data?.value ?? null,
      days_since_pr: daysSincePR,
      total_workouts: totalWorkoutsResult.count ?? 0,
      current_streak: currentStreak,
    };

    return NextResponse.json(summary);
  } catch (error) {
    console.error('Dashboard summary error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
