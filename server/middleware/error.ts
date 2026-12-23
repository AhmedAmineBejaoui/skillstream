import type { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/errors';
import { safeRoute } from './request-log';

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    // Do not attempt another response or forward potentially sensitive raw errors.
    return next(new Error('Request failed after response headers were sent'));
  }
  const candidate = error && typeof error === 'object' ? error as { status?: unknown; statusCode?: unknown } : {};
  const requestedStatus = candidate.status ?? candidate.statusCode;
  const status = typeof requestedStatus === 'number' && Number.isInteger(requestedStatus) &&
    requestedStatus >= 400 && requestedStatus <= 599 ? requestedStatus : 500;
  const knownClientError = error instanceof ApiError && status < 500;
  const code = knownClientError ? error.code : status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR';
  const message = knownClientError ? error.message : status >= 500 ? 'Internal Server Error' : 'Invalid request';
  const details = knownClientError ? error.details ?? null : null;

  // Do not serialize raw errors, request bodies, or URLs into application logs.
  console.error(`API error ${status} ${safeRoute(req)}`);
  res.status(status).json({
    success: false,
    error: { code, message, details, timestamp: new Date().toISOString(), path: safeRoute(req) }
  });
}
