import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase';

export async function GET() {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const { data: records, error } = await supabase
      .from('personal_records')
      .select('*, exercises(id, name, muscle_group)')
      .eq('user_id', userId)
      .order('achieved_at', { ascending: false });

    if (error) {
      console.error('Error fetching personal records:', error);
      return NextResponse.json(
        { error: 'Failed to fetch personal records' },
        { status: 500 }
      );
    }

    return NextResponse.json(records);
  } catch (error) {
    console.error('PRs analytics error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
