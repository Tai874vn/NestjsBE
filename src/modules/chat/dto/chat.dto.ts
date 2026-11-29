/**
 * Request DTOs and response types for the chat module.
 * It validates room creation, message sending, room joining, message history queries, typing updates, and read receipts.
 *
 * Calls: trimString; optionalTrimString
 * Used by:
 *   - src/modules/chat/controllers/chat.controller.ts
 *   - src/modules/chat/gateways/chat.gateway.ts
 *   - src/modules/chat/services/chat-message-fanout.service.ts
 *   - src/modules/chat/services/chat.service.ts
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsInt,
  IsOptional,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';
import {
  optionalTrimString,
  trimString,
} from '../../../common/dto/string.transforms';

/** Payload for POST /api/chat/rooms and Socket.IO create-room: optional name, memberIds (1-20), and isPrivate flag. */
export class CreateRoomDto {
  @ApiPropertyOptional({
    description: 'Room name (optional for private chats)',
  })
  @Transform(optionalTrimString)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiProperty({ description: 'Array of user IDs to add to the room' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(1, { each: true })
  memberIds: number[];

  @ApiPropertyOptional({
    description: 'Whether the room is private',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;
}

/** Payload for Socket.IO send-message: target roomId and trimmed message content (1-5000 chars). */
export class SendMessageDto {
  @ApiProperty({ description: 'Room ID' })
  @IsInt()
  @Min(1)
  roomId: number;

  @ApiProperty({ description: 'Message content' })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content: string;
}

/** Payload for Socket.IO join-room and leave-room events: target roomId. */
export class JoinRoomDto {
  @ApiProperty({ description: 'Room ID to join' })
  @IsInt()
  @Min(1)
  roomId: number;
}

/** Payload for Socket.IO get-messages and history queries: roomId, optional limit (1-100), and before ID cursor. */
export class GetMessagesDto {
  @ApiProperty({ description: 'Room ID' })
  @IsInt()
  @Min(1)
  roomId: number;

  @ApiPropertyOptional({
    description: 'Number of messages to fetch',
    default: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Load messages before this message ID (cursor)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  before?: number;
}

/** Payload for Socket.IO typing event: target roomId and isTyping status flag. */
export class TypingDto {
  @ApiProperty({ description: 'Room ID' })
  @IsInt()
  @Min(1)
  roomId: number;

  @ApiProperty({ description: 'Whether user is typing' })
  @IsBoolean()
  isTyping: boolean;
}

// Response types
export interface MessageResponse {
  id: number;
  content: string;
  roomId: number;
  sender: {
    id: number;
    name: string;
    avatar: string | null;
  };
  createdAt: Date;
}

export interface RoomResponse {
  id: number;
  name: string | null;
  isPrivate: boolean;
  members: {
    id: number;
    name: string;
    avatar: string | null;
    lastReadAt?: Date;
  }[];
  lastMessage?: MessageResponse;
  unreadCount: number;
  updatedAt: Date;
  createdAt: Date;
}

/** Payload for Socket.IO mark-as-read event: roomId whose messages are marked read. */
export class MarkAsReadDto {
  @IsInt()
  @Min(1)
  roomId: number;
}
