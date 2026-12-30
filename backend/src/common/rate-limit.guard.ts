import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export interface RateLimitOptions {
  limit: number;
  ttlMs: number;
}

const RATE_LIMIT_KEY = 'rate_limit_options';

export const RateLimit = (limit: number, ttlMs = 60000) =>
  SetMetadata(RATE_LIMIT_KEY, { limit, ttlMs } satisfies RateLimitOptions);

interface HitRecord {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly store = new Map<string, HitRecord>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options =
      this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? { limit: 60, ttlMs: 60000 };

    const req = context.switchToHttp().getRequest<{
      ip?: string;
      headers?: Record<string, string | string[] | undefined>;
      route?: { path?: string };
      url?: string;
    }>();

    const forwarded = req.headers?.['x-forwarded-for'];
    const clientIp =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() ||
      req.ip ||
      'unknown';
    const routeKey = `${clientIp}:${req.route?.path ?? req.url ?? 'global'}`;

    const now = Date.now();
    const existing = this.store.get(routeKey);

    if (!existing || now > existing.resetAt) {
      this.store.set(routeKey, { count: 1, resetAt: now + options.ttlMs });
      return true;
    }

    if (existing.count >= options.limit) {
      throw new HttpException(
        'Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count += 1;
    return true;
  }
}
