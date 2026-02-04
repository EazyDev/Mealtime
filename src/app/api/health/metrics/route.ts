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
    const type = searchParams.get('type');
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const supabase = createServerClient();

    let query = supabase
      .from('health_metrics')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (type) {
      query = query.eq('metric_type', type);
    }
    if (from) {
      query = query.gte('date', from);
    }
    if (to) {
      query = query.lte('date', to);
    }

    const { data: metrics, error } = await query;

    if (error) {
      console.error('Error fetching health metrics:', error);
      return NextResponse.json(
        { error: 'Failed to fetch health metrics' },
        { status: 500 }
      );
    }

    return NextResponse.json(metrics);
  } catch (error) {
    console.error('Fetch health metrics error:', error);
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
    const { date, metric_type, value, unit, source } = body;

    if (!date || !metric_type || value === undefined || value === null) {
      return NextResponse.json(
        { error: 'date, metric_type, and value are required' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    const { data: metric, error } = await supabase
      .from('health_metrics')
      .insert({
        user_id: userId,
        date,
        metric_type,
        value,
        unit: unit || null,
        source: source || 'manual',
      })
      .select('*')
      .single();

    if (error) {
      console.error('Error creating health metric:', error);
      return NextResponse.json(
        { error: 'Failed to create health metric' },
        { status: 500 }
      );
    }

    return NextResponse.json(metric, { status: 201 });
  } catch (error) {
    console.error('Create health metric error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
