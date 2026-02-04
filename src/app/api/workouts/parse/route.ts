import { NextResponse } from 'next/server';
import { getAuthUserId } from '@/lib/auth';
import { parseWorkoutText } from '@/lib/parser';

export async function POST(request: Request) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { text } = await request.json();

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Workout text is required' },
        { status: 400 }
      );
    }

    const parsed = parseWorkoutText(text);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Parse workout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
