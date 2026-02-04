import { cookies } from 'next/headers';
import { createServerClient } from './supabase';
import bcrypt from 'bcryptjs';

const SESSION_COOKIE = 'fitness_session';
const SESSION_EXPIRY_DAYS = 7;

export interface Session {
  user_id: string;
  expires_at: number;
}

/**
 * Create a simple session token
 */
function createSessionToken(userId: string): string {
  const session: Session = {
    user_id: userId,
    expires_at: Date.now() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
  };
  return Buffer.from(JSON.stringify(session)).toString('base64');
}

/**
 * Decode a session token
 */
function decodeSessionToken(token: string): Session | null {
  try {
    const session: Session = JSON.parse(Buffer.from(token, 'base64').toString());
    if (session.expires_at < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

/**
 * Verify PIN and create session
 */
export async function verifyPin(pin: string): Promise<{ success: boolean; userId?: string }> {
  const supabase = createServerClient();

  const { data: users, error } = await supabase.from('users').select('id, pin_hash').limit(1);

  if (error || !users || users.length === 0) {
    // If no users exist, create the first one with this PIN
    const pinHash = await bcrypt.hash(pin, 10);
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({ pin_hash: pinHash, settings: {} })
      .select('id')
      .single();

    if (createError || !newUser) {
      return { success: false };
    }

    return { success: true, userId: newUser.id };
  }

  const user = users[0];
  const isValid = await bcrypt.compare(pin, user.pin_hash);

  if (!isValid) {
    return { success: false };
  }

  return { success: true, userId: user.id };
}

/**
 * Set session cookie
 */
export async function setSession(userId: string): Promise<void> {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60,
    path: '/',
  });
}

/**
 * Get current session
 */
export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return decodeSessionToken(token);
}

/**
 * Clear session
 */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Get authenticated user ID or return null
 */
export async function getAuthUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.user_id ?? null;
}
