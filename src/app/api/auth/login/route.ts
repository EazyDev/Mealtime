import { NextResponse } from 'next/server';
import { verifyPin, setSession } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { pin } = await request.json();

    if (!pin || typeof pin !== 'string') {
      return NextResponse.json({ error: 'PIN is required' }, { status: 400 });
    }

    const result = await verifyPin(pin);

    if (!result.success || !result.userId) {
      return NextResponse.json({ error: 'Invalid PIN' }, { status: 401 });
    }

    await setSession(result.userId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
