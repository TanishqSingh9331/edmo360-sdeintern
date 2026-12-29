import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, ComplianceError } from './errors';

export function handleApiError(err: unknown) {
  if (err instanceof ComplianceError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        issues: err.issues,
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: err.issues[0]?.message ?? 'Invalid request payload.',
        code: 'VALIDATION_ERROR',
        issues: err.issues,
      },
      { status: 400 }
    );
  }

  if (err instanceof SyntaxError) {
    return NextResponse.json(
      {
        error: 'Malformed JSON payload in request body.',
        code: 'INVALID_JSON',
      },
      { status: 400 }
    );
  }

  console.error('[EDMO360 API Error]', err);
  return NextResponse.json(
    {
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_SERVER_ERROR',
    },
    { status: 500 }
  );
}
