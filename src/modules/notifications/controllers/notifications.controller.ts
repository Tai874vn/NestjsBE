/**
 * HTTP routes for the notifications module. Lists the signed-in user's notifications, returns their unread count, and marks one or all notifications as read.
 * Routes: GET /api/notifications -> list(); GET /api/notifications/unread-count -> unreadCount(); PATCH /api/notifications/read-all -> markAllAsRead(); PATCH /api/notifications/:id/read -> markAsRead().
 *
 * Calls: NotificationsService; JwtAuthGuard
 * Used by:
 *   - src/modules/notifications/notifications.module.ts
 */

import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ValidatedUser } from '../../../types';
import { NotificationsQueryDto } from '../dto/notifications-query.dto';
import { NotificationsService } from '../services/notifications.service';

/** Authenticated routes under /api/notifications: cursor-paginated list, unread count, and mark-as-read endpoints. */
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: ValidatedUser,
    @Query() query: NotificationsQueryDto,
  ) {
    return this.notificationsService.list(user.id, query);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: ValidatedUser) {
    return this.notificationsService.unreadCount(user.id);
  }

  @Patch('read-all')
  markAllAsRead(@CurrentUser() user: ValidatedUser) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Patch(':id/read')
  markAsRead(
    @CurrentUser() user: ValidatedUser,
    @Param('id', ParseIntPipe) notificationId: number,
  ) {
    return this.notificationsService.markAsRead(notificationId, user.id);
  }
}
