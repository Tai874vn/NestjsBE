/**
 * Recommendations module service that saves and reads recent recommendation results in the database as a fallback to Redis.
 * It upserts the latest snapshot by scope key and deletes older snapshots for the same query.
 *
 * Calls: prisma.recommendationSnapshot; ConfigService; CachedRecommendationResult
 * Used by:
 *   - src/modules/recommendations/recommendations.module.ts
 *   - src/modules/recommendations/services/recommendations.service.ts
 */

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, RecommendationSnapshotKind } from '@prisma/client';
import { PrismaService } from '../../../prisma.service';
import { CachedRecommendationResult } from './recommendation-cache.service';

/** Persists and reads recent recommendation snapshots in Prisma as a durable fallback when Redis cache misses. */
@Injectable()
export class RecommendationSnapshotService {
  private readonly maxAgeMs: number;

  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    this.maxAgeMs =
      configService.get<number>(
        'RECOMMENDATION_SNAPSHOT_MAX_AGE_SECONDS',
        86_400,
      ) * 1000;
  }

  getJobs<T>(
    userId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
  ): Promise<CachedRecommendationResult<T> | undefined> {
    return this.get<T>(this.jobsScopeKey(userId, topK, poolSize, fingerprint));
  }

  saveJobs<T>(
    userId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
    value: CachedRecommendationResult<T>,
  ): Promise<void> {
    return this.save({
      scopeKey: this.jobsScopeKey(userId, topK, poolSize, fingerprint),
      userId,
      kind: RecommendationSnapshotKind.JOBS,
      jobId: null,
      hiringPostId: null,
      topK,
      poolSize,
      value,
    });
  }

  getCandidates<T>(
    userId: number,
    jobId: number,
    topK: number,
    poolSize: number,
  ): Promise<CachedRecommendationResult<T> | undefined> {
    return this.get<T>(this.candidatesScopeKey(userId, jobId, topK, poolSize));
  }

  saveCandidates<T>(
    userId: number,
    jobId: number,
    topK: number,
    poolSize: number,
    value: CachedRecommendationResult<T>,
  ): Promise<void> {
    return this.save({
      scopeKey: this.candidatesScopeKey(userId, jobId, topK, poolSize),
      userId,
      kind: RecommendationSnapshotKind.CANDIDATES,
      jobId,
      hiringPostId: null,
      topK,
      poolSize,
      value,
    });
  }

  getHiringPostCandidates<T>(
    userId: number,
    hiringPostId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
  ): Promise<CachedRecommendationResult<T> | undefined> {
    return this.get<T>(
      this.hiringPostCandidatesScopeKey(
        userId,
        hiringPostId,
        topK,
        poolSize,
        fingerprint,
      ),
    );
  }

  saveHiringPostCandidates<T>(
    userId: number,
    hiringPostId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
    value: CachedRecommendationResult<T>,
  ): Promise<void> {
    return this.save({
      scopeKey: this.hiringPostCandidatesScopeKey(
        userId,
        hiringPostId,
        topK,
        poolSize,
        fingerprint,
      ),
      userId,
      kind: RecommendationSnapshotKind.CANDIDATES,
      jobId: null,
      hiringPostId,
      topK,
      poolSize,
      value,
    });
  }

  private async get<T>(
    scopeKey: string,
  ): Promise<CachedRecommendationResult<T> | undefined> {
    const snapshot = await this.prisma.recommendationSnapshot.findFirst({
      where: {
        scopeKey,
        generatedAt: { gte: new Date(Date.now() - this.maxAgeMs) },
      },
      select: {
        data: true,
        modelName: true,
        elapsedMs: true,
        generatedAt: true,
      },
    });

    if (!snapshot) {
      return undefined;
    }

    const data = Array.isArray(snapshot.data) ? snapshot.data : [];

    return {
      data: data as T[],
      model: snapshot.modelName ?? '',
      elapsedMs: snapshot.elapsedMs ?? 0,
      generatedAt: snapshot.generatedAt.toISOString(),
    };
  }

  private async save<T>({
    scopeKey,
    userId,
    kind,
    jobId,
    hiringPostId,
    topK,
    poolSize,
    value,
  }: {
    scopeKey: string;
    userId: number;
    kind: RecommendationSnapshotKind;
    jobId: number | null;
    hiringPostId: number | null;
    topK: number;
    poolSize: number;
    value: CachedRecommendationResult<T>;
  }): Promise<void> {
    const data = this.toJson(value.data);
    const generatedAt = this.toDate(value.generatedAt);

    await this.prisma.$transaction([
      this.prisma.recommendationSnapshot.upsert({
        where: { scopeKey },
        update: {
          data,
          modelName: value.model,
          elapsedMs: value.elapsedMs,
          generatedAt,
          topK,
          poolSize,
          jobId,
          hiringPostId,
        },
        create: {
          scopeKey,
          userId,
          kind,
          jobId,
          hiringPostId,
          topK,
          poolSize,
          data,
          modelName: value.model,
          elapsedMs: value.elapsedMs,
          generatedAt,
        },
      }),
      this.prisma.recommendationSnapshot.deleteMany({
        where: {
          userId,
          kind,
          jobId,
          hiringPostId,
          topK,
          poolSize,
          scopeKey: { not: scopeKey },
        },
      }),
    ]);
  }

  private jobsScopeKey(
    userId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
  ): string {
    return `jobs:${userId}:${topK}:${poolSize}:${fingerprint}`;
  }

  private candidatesScopeKey(
    userId: number,
    jobId: number,
    topK: number,
    poolSize: number,
  ): string {
    return `candidates:${userId}:${jobId}:${topK}:${poolSize}`;
  }

  private hiringPostCandidatesScopeKey(
    userId: number,
    hiringPostId: number,
    topK: number,
    poolSize: number,
    fingerprint: string,
  ): string {
    return `hiring-post-candidates:${userId}:${hiringPostId}:${topK}:${poolSize}:${fingerprint}`;
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }

  private toDate(value: string): Date {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date() : date;
  }
}
