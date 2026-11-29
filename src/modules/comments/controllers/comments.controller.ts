/**
 * HTTP controller for service reviews in the comments module.
 * Routes: POST /api/comments -> create(); GET /api/comments -> findAll(); GET /api/comments/by-job/:jobId -> findByJob(); PUT /api/comments/:id -> update(); DELETE /api/comments/:id -> remove().
 *
 * Calls: CommentsService; JwtAuthGuard
 * Used by:
 *   - src/modules/comments/comments.module.ts
 */

import {
  Controller,
  Get,
  Post,
  Body,
  Put,
  Param,
  Delete,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { CommentsService } from '../services/comments.service';
import { CreateCommentDto } from '../dto/create-comment.dto';
import { UpdateCommentDto } from '../dto/update-comment.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { Public } from '../../../common/decorators/public.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ValidatedUser } from '../../../types';

/** Public read and authenticated write routes for service reviews under /api/comments. */
@Controller('comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  create(
    @Body() createDto: CreateCommentDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.commentsService.create(createDto, user.id);
  }

  @Public()
  @Get()
  findAll() {
    return this.commentsService.findAll();
  }

  @Public()
  @Get('by-job/:jobId')
  findByJob(@Param('jobId', ParseIntPipe) jobId: number) {
    return this.commentsService.findByJob(jobId);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateCommentDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.commentsService.update(id, updateDto, user.id, user.role);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.commentsService.remove(id, user.id, user.role);
  }
}
