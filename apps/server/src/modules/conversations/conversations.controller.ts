import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import type { RequestUser } from '../../common/auth/auth.types.js';
import { ConversationsService } from './conversations.service.js';
import {
  AddGroupMembersDto,
  CreateDirectConversationDto,
  CreateGroupConversationDto,
  ListMessagesQueryDto,
  SendMessageDto,
  SyncConversationsQueryDto,
  UpdateConversationSettingsDto,
  UpdateConversationDto,
  UpdateGroupMemberRoleDto,
} from './dto/conversation.dto.js';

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

  @Get('sync')
  sync(@CurrentUser() user: RequestUser, @Query() query: SyncConversationsQueryDto) {
    return this.conversationsService.syncConversations(user.id, query);
  }

  @Post('direct')
  createDirect(@CurrentUser() user: RequestUser, @Body() dto: CreateDirectConversationDto) {
    return this.conversationsService.createDirectConversation(user.id, dto);
  }

  @Post('groups')
  createGroup(@CurrentUser() user: RequestUser, @Body() dto: CreateGroupConversationDto) {
    return this.conversationsService.createGroupConversation(user.id, dto);
  }

  @Get(':conversationId')
  getDetail(@CurrentUser() user: RequestUser, @Param('conversationId') conversationId: string) {
    return this.conversationsService.getConversationDetail(user.id, conversationId);
  }

  @Patch(':conversationId')
  update(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Body() dto: UpdateConversationDto,
  ) {
    return this.conversationsService.updateConversation(user.id, conversationId, dto);
  }

  @Post(':conversationId/leave')
  leave(@CurrentUser() user: RequestUser, @Param('conversationId') conversationId: string) {
    return this.conversationsService.leaveConversation(user.id, conversationId);
  }

  @Patch(':conversationId/settings')
  updateSettings(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Body() dto: UpdateConversationSettingsDto,
  ) {
    return this.conversationsService.updateConversationSettings(user.id, conversationId, dto);
  }

  @Post(':conversationId/members')
  addMembers(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Body() dto: AddGroupMembersDto,
  ) {
    return this.conversationsService.addGroupMembers(user.id, conversationId, dto);
  }

  @Post(':conversationId/members/:memberUserId/remove')
  removeMember(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Param('memberUserId') memberUserId: string,
  ) {
    return this.conversationsService.removeGroupMember(user.id, conversationId, memberUserId);
  }

  @Patch(':conversationId/members/:memberUserId/role')
  updateMemberRole(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Param('memberUserId') memberUserId: string,
    @Body() dto: UpdateGroupMemberRoleDto,
  ) {
    return this.conversationsService.updateGroupMemberRole(
      user.id,
      conversationId,
      memberUserId,
      dto,
    );
  }

  @Get(':conversationId/messages')
  listMessages(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.conversationsService.listMessages(user.id, conversationId, query);
  }

  @Post(':conversationId/messages')
  sendMessage(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.conversationsService.sendMessage(user.id, conversationId, dto);
  }

  @Post(':conversationId/messages/:messageId/revoke')
  revokeMessage(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
  ) {
    return this.conversationsService.revokeMessage(user.id, conversationId, messageId);
  }

  @Post(':conversationId/messages/:messageId/delete')
  deleteMessage(
    @CurrentUser() user: RequestUser,
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
  ) {
    return this.conversationsService.deleteMessageForMe(user.id, conversationId, messageId);
  }
}
