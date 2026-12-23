import type { Request, Response, NextFunction } from 'express';

const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

// Express route.path is the declared route template, not the requested URL.
export function safeRoute(req: Request): string {
  const route: unknown = req.route?.path;
  return typeof route === 'string' ? route : '/api';
}

export function requestLog(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  const isApi = req.path === '/api' || req.path.startsWith('/api/');
  res.on('finish', () => {
    if (!isApi) return;
    const method = METHODS.has(req.method) ? req.method : 'OTHER';
    console.log(`${method} ${safeRoute(req)} ${res.statusCode} in ${Date.now() - start}ms`);
  });
  next();
}
