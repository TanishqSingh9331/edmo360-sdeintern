import type { CheckIssue } from '@/types/domain';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST', details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required. Please sign in to continue.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'Access denied. Admissions advisors do not have permission to use the Campaign Planner.'
  ) {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested resource was not found.') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class GateError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 409, 'APPROVAL_GATE_BLOCKED', details);
  }
}

export class ComplianceError extends AppError {
  public readonly issues: CheckIssue[];

  constructor(issues: CheckIssue[], message = 'Approval blocked by compliance checks.') {
    super(message, 422, 'COMPLIANCE_CHECK_FAILED', { issues });
    this.issues = issues;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class ProviderUnavailableError extends AppError {
  constructor(message: string) {
    super(message, 503, 'PROVIDER_UNAVAILABLE');
  }
}
