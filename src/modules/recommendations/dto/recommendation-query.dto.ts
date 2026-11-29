/**
 * Recommendations module DTO that validates topK, poolSize, cacheOnly, and forceRefresh query parameters.
 *
 * Calls: nothing from this project
 * Used by:
 *   - src/modules/recommendations/controllers/recommendations.controller.ts
 *   - src/modules/recommendations/services/recommendations.service.ts
 */

import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query params for /api/recommendations routes: topK (1-50), poolSize (1-500), cacheOnly, and forceRefresh flags. */
export class RecommendationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  topK?: number = 10;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  poolSize?: number = 100;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true' || value === '1') return true;
    if (value === false || value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  cacheOnly?: boolean = false;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true' || value === '1') return true;
    if (value === false || value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  forceRefresh?: boolean = false;
}
