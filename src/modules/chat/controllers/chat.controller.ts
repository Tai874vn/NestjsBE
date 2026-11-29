/**
 * HTTP controller for chat rooms and message history in the chat module.
 * Routes: POST /api/chat/rooms -> createRoom(); GET /api/chat/rooms -> getUserRooms(); GET /api/chat/rooms/:id -> getRoom(); GET /api/chat/rooms/:id/messages -> getRoomMessages(); POST /api/chat/rooms/:id/leave -> leaveRoom(); GET /api/chat/start/:userId -> startPrivateChat().
 *
 * Calls: ChatService; JwtAuthGuard
 * Used by:
 *   - src/modules/chat/chat.module.ts
 */

import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ChatService } from '../services/chat.service';
import { CreateRoomDto } from '../dto/chat.dto';

/** Authenticated routes under /api/chat: room CRUD, message history, leaving rooms, and starting 1-on-1 private chats. */
@ApiTags('Chat')
@Controller('chat')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('rooms')
  @ApiOperation({ summary: 'Create a new chat room' })
  async createRoom(
    @Body() createRoomDto: CreateRoomDto,
    @CurrentUser() user: { id: number },
  ) {
    const room = await this.chatService.createRoom(user.id, createRoomDto);
    return {
      message: 'Room created successfully',
      content: room,
    };
  }

  @Get('rooms')
  @ApiOperation({ summary: 'Get all chat rooms for the current user' })
  async getUserRooms(@CurrentUser() user: { id: number }) {
    const rooms = await this.chatService.getUserRooms(user.id);
    return {
      message: 'Rooms fetched successfully',
      content: rooms,
    };
  }

  @Get('rooms/:id')
  @ApiOperation({ summary: 'Get a specific chat room' })
  async getRoom(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number },
  ) {
    const room = await this.chatService.getRoom(id, user.id);
    return {
      message: 'Room fetched successfully',
      content: room,
    };
  }

  @Get('rooms/:id/messages')
  @ApiOperation({ summary: 'Get messages from a chat room' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'before',
    required: false,
    type: Number,
    description: 'Load messages before this message ID',
  })
  async getRoomMessages(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
    @CurrentUser() user?: { id: number },
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    const parsedBefore = before ? parseInt(before, 10) : undefined;

    const messages = await this.chatService.getMessages(user!.id, {
      roomId: id,
      limit: Math.min(Math.max(isNaN(parsedLimit) ? 50 : parsedLimit, 1), 100),
      before: parsedBefore && !isNaN(parsedBefore) ? parsedBefore : undefined,
    });
    return {
      message: 'Messages fetched successfully',
      content: messages,
    };
  }

  @Post('rooms/:id/leave')
  @ApiOperation({ summary: 'Leave a chat room' })
  async leaveRoom(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number },
  ) {
    await this.chatService.leaveRoom(id, user.id);
    return {
      message: 'Left room successfully',
    };
  }

  @Get('start/:userId')
  @ApiOperation({ summary: 'Start or get private chat with a user' })
  async startPrivateChat(
    @Param('userId', ParseIntPipe) otherUserId: number,
    @CurrentUser() user: { id: number },
  ) {
    // Try to find existing private room
    const existingRoom = await this.chatService.findPrivateRoom(
      user.id,
      otherUserId,
    );

    if (existingRoom) {
      const room = await this.chatService.getRoom(existingRoom.id, user.id);
      return {
        message: 'Private chat found',
        content: room,
      };
    }

    // Create new private room
    const room = await this.chatService.createRoom(user.id, {
      memberIds: [otherUserId],
      isPrivate: true,
    });

    return {
      message: 'Private chat created',
      content: room,
    };
  }
}
