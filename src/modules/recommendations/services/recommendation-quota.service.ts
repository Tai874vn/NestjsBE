/**
 * Recommendations module service that enforces each user's daily AI recommendation limit (5 per day, or 100 for admins).
 * It reads, checks, reserves, consumes, and refunds daily usage in UTC day windows.
 *
 * Calls: prisma.recommendationQuotaUsage; Role
 * Used by:
 *   - src/modules/recommendations/recommendations.module.ts
 *   - src/modules/recommendations/services/recommendations.service.ts
 */

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Role } from '../../../common/constants/roles';
import { PrismaService } from '../../../prisma.service';

const DAILY_RECOMMENDATION_LIMIT = 5;
const ADMIN_DAILY_RECOMMENDATION_LIMIT = 100;

export type RecommendationQuota = {
  limit: number;
  used: number;
  remaining: number;
  resetAt: string;
};

/** Enforces daily UTC AI recommendation limits (5/day users, 100/day admins) in Prisma with reserve and refund support. */
@Injectable()
export class RecommendationQuotaService {
  constructor(private readonly prisma: PrismaService) {}

  async getQuotaForUser(
    userId: number,
    role?: Role | string | null,
  ): Promise<RecommendationQuota> {
    const { dayStart, resetAt } = this.quotaWindow();
    const limit = this.limitForRole(role);
    const usage = await this.prisma.recommendationQuotaUsage.findUnique({
      where: { userId_day: { userId, day: dayStart } },
      select: { used: true },
    });
    const used = usage?.used ?? 0;
    return this.quotaFromUsage(used, resetAt, limit);
  }

  async ensureAvailable(
    userId: number,
    role?: Role | string | null,
  ): Promise<void> {
    const quota = await this.getQuotaForUser(userId, role);
    if (quota.remaining <= 0) {
      throw this.quotaExceeded();
    }
  }

  async reserve(
    userId: number,
    role?: Role | string | null,
  ): Promise<RecommendationQuota> {
    return this.consume(userId, role);
  }

  async consume(
    userId: number,
    role?: Role | string | null,
  ): Promise<RecommendationQuota> {
    const { dayStart, resetAt } = this.quotaWindow();
    const limit = this.limitForRole(role);
    const usage = await this.prisma.$transaction(async (tx) => {
      const nextUsage = await tx.recommendationQuotaUsage.upsert({
        where: { userId_day: { userId, day: dayStart } },
        create: { userId, day: dayStart, used: 1 },
        update: { used: { increment: 1 } },
        select: { used: true },
      });

      if (nextUsage.used > limit) {
        await tx.recommendationQuotaUsage.update({
          where: { userId_day: { userId, day: dayStart } },
          data: { used: { decrement: 1 } },
        });
      }

      return nextUsage;
    });

    const normalizedUsed = Math.max(0, usage.used);
    if (normalizedUsed > limit) {
      throw this.quotaExceeded();
    }

    return this.quotaFromUsage(normalizedUsed, resetAt, limit);
  }

  async refund(
    userId: number,
    role?: Role | string | null,
  ): Promise<RecommendationQuota> {
    const { dayStart, resetAt } = this.quotaWindow();
    const limit = this.limitForRole(role);
    const usage = await this.prisma.$transaction(async (tx) => {
      const current = await tx.recommendationQuotaUsage.findUnique({
        where: { userId_day: { userId, day: dayStart } },
        select: { used: true },
      });

      if (!current || current.used <= 0) {
        return { used: 0 };
      }

      return tx.recommendationQuotaUsage.update({
        where: { userId_day: { userId, day: dayStart } },
        data: { used: { decrement: 1 } },
        select: { used: true },
      });
    });

    const normalizedUsed = Math.max(0, usage.used);
    return this.quotaFromUsage(normalizedUsed, resetAt, limit);
  }

  private quotaExceeded() {
    return new HttpException(
      'Daily AI recommendation limit reached',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private quotaFromUsage(
    used: number,
    resetAt: Date,
    limit: number,
  ): RecommendationQuota {
    const normalizedUsed = Math.min(limit, Math.max(0, used));
    return {
      limit,
      used: normalizedUsed,
      remaining: Math.max(0, limit - normalizedUsed),
      resetAt: resetAt.toISOString(),
    };
  }

  private limitForRole(role?: Role | string | null) {
    return role === Role.ADMIN
      ? ADMIN_DAILY_RECOMMENDATION_LIMIT
      : DAILY_RECOMMENDATION_LIMIT;
  }

  private quotaWindow() {
    const now = new Date();
    const resetAt = new Date(now);
    resetAt.setUTCHours(24, 0, 0, 0);
    const day = now.toISOString().slice(0, 10);
    const dayStart = new Date(`${day}T00:00:00.000Z`);
    return {
      dayStart,
      resetAt,
    };
  }
}
