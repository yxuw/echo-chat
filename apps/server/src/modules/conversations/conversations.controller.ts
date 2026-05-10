import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import type { RequestUser } from '../../common/auth/auth.types.js';
import { ConversationsService } from './conversations.service.js';
import { CreateDirectConversationDto, SendTextMessageDto } from './dto/conversation.dto.js';

@ApiTags('conversations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.conversationsService.listConversations(user.id);
  }

  @Post('direct')
  createDirect(@CurrentUser() user: RequestUser, @Body() dto: CreateDirectConversationDto) {
    return this.conversationsService.createDirectConversation(user.id, dto);
  }

  @Get(':conversationId/messages')
  listMessages(@CurrentUser() user: RequestUser, @Param('conversationId') conversationId: string) {
    return this.conversationsService.listMessages(user.id, conversationId);
  }

  @Post(':conversationId/messages')
  sendMessage(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendTextMessageDto,
  ) {
    return this.conversationsService.sendTextMessage(user.id, conversationId, dto);
  }
}
