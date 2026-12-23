import type { NextFunction, Request, Response } from 'express';

const MINUTE = 60_000;
/** Routes where guessing is worth something: passwords, CAPTCHA answers and reset links. */
const SENSITIVE = /^\/api\/auth\/(login|signup|captcha|forgot-password|reset-password|change-password|delete-account)\/?$/;

/** Number from an environment variable. 0 switches the limit off. */
const limit = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) ? value : fallback;
};

/** Vercel sets x-forwarded-for itself. Anywhere else a client could invent it, so the address of the connection counts. */
function clientOf(req: Request) {
  const forwarded = process.env.VERCEL ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '';
  return forwarded || req.socket.remoteAddress || 'unknown';
}

/**
 * Limits the requests of one address per minute. The counters live in the memory of one gateway instance,
 * so with several instances the real limit is higher. It slows down guessing; it is no protection against an attack from many addresses.
 */
export function rateLimit() {
  const limits = { sensitive: limit('RATE_LIMIT_AUTH', 30), all: limit('RATE_LIMIT_ALL', 600) };
  let windowStart = Date.now();
  let counts = new Map<string, number>();

  return (req: Request, res: Response, next: NextFunction) => {
    if (Date.now() - windowStart >= MINUTE) {
      windowStart = Date.now();
      counts = new Map();
    }
    const client = clientOf(req);
    for (const group of SENSITIVE.test(req.path) ? (['sensitive', 'all'] as const) : (['all'] as const)) {
      const key = `${group} ${client}`;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      if (limits[group] && count > limits[group]) {
        res.setHeader('Retry-After', Math.ceil((windowStart + MINUTE - Date.now()) / 1000));
        res.status(429).json({ statusCode: 429, message: 'Too many requests. Wait a minute and try again.', error: 'Too Many Requests' });
        return;
      }
    }
    next();
  };
}
