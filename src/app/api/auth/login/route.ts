import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  findDemoUserByEmail,
  findDemoUserById,
  getSessionCookieConfig,
  signSessionToken,
} from '@/lib/auth';
import { ValidationError } from '@/lib/errors';
import { handleApiError } from '@/lib/http';

const loginSchema = z.object({
  userId: z.string().optional(),
  email: z.string().email().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    const user = parsed.userId
      ? findDemoUserById(parsed.userId)
      : parsed.email
      ? findDemoUserByEmail(parsed.email)
      : undefined;

    if (!user) {
      throw new ValidationError(
        'Unknown Connected University demo account. Select a valid user.'
      );
    }

    const token = signSessionToken(user);
    const res = NextResponse.json({ user });
    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
