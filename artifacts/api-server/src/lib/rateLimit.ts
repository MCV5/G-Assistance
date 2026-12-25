import type { NextFunction, Request, Response } from "express";

/**
 * Small in-memory fixed-window rate limiter for the tester phase.
 *
 * Honest limits: counters live in this process only. They reset when
 * Render restarts the service and they are not shared across multiple
 * instances. That is acceptable for a small tester group, but move to a
 * shared store (database or Redis) before any wide public launch.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function clientKey(req: Request): string {
  // Behind Render's proxy, req.ip is the client when trust proxy is set.
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export type RateLimitOptions = {
  /** Namespace so different endpoints do not share counters. */
  keyPrefix: string;
  windowMs: number;
  /** Max requests per window for unauthenticated / guest callers. */
  max: number;
  /** Higher allowance for signed-in users, when provided. */
  maxAuthenticated?: number;
  /** Optional global cap across all callers in the same window. */
  globalMax?: number;
  message: string;
};

export function rateLimit(options: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    sweep(now);

    const authenticated = Boolean(req.isAuthenticated?.());
    const limit =
      authenticated && options.maxAuthenticated
        ? options.maxAuthenticated
        : options.max;
    const identity = authenticated && req.user?.id
      ? `user:${req.user.id}`
      : `ip:${clientKey(req)}`;

    const checks: { key: string; max: number }[] = [
      { key: `${options.keyPrefix}:${identity}`, max: limit },
    ];
    if (options.globalMax) {
      checks.push({
        key: `${options.keyPrefix}:global`,
        max: options.globalMax,
      });
    }

    for (const check of checks) {
      const bucket = buckets.get(check.key);
      if (bucket && bucket.resetAt > now && bucket.count >= check.max) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((bucket.resetAt - now) / 1000),
        );
        res.setHeader("Retry-After", String(retryAfterSec));
        res.status(429).json({
          error: options.message,
          retryAfterSeconds: retryAfterSec,
        });
        return;
      }
    }

    for (const check of checks) {
      const bucket = buckets.get(check.key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(check.key, { count: 1, resetAt: now + options.windowMs });
      } else {
        bucket.count += 1;
      }
    }

    next();
  };
}

/** Test helper: clears all counters. Not used by routes. */
export function resetRateLimitsForTest() {
  buckets.clear();
}
