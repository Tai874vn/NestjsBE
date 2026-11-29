/**
 * Posts module DTOs that validate feed and comment pagination queries and payloads for creating posts, creating comments, and updating comments.
 *
 * Calls: optionalTrimString; trimString
 * Used by:
 *   - src/modules/posts/controllers/posts.controller.ts
 *   - src/modules/posts/services/posts.service.ts
 */

import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  optionalTrimString,
  trimString,
} from '../../../common/dto/string.transforms';

/** Query parameters for GET /api/posts/feed: optional base64url cursor and limit (1–20, default 10). */
export class FeedQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number = 10;
}

/** Query parameters for listing post comments or replies: optional numeric comment id cursor and limit (1–20). */
export class CommentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cursor?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit: number = 10;
}

/** Body of POST /api/posts: optional post text up to 3,000 chars (an image upload may be sent instead or alongside). */
export class CreatePostDto {
  @Transform(optionalTrimString)
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  content?: string;
}

/** Body of POST /api/posts/:id/comments and .../replies: trimmed comment text (1–1,000 chars). */
export class CreatePostCommentDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content: string;
}

/** Body of PUT /api/posts/:postId/comments/:commentId: updated trimmed comment text (1–1,000 chars). */
export class UpdatePostCommentDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content: string;
}
