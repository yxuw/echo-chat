import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  ConversationSync,
  MessageContent,
  MessagePage,
} from '@echochat/shared';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type {
  CreateDirectConversationDto,
  CreateGroupConversationDto,
  AddGroupMembersDto,
  ListMessagesQueryDto,
  SendMessageDto,
  SyncConversationsQueryDto,
  UpdateConversationSettingsDto,
  UpdateConversationDto,
  UpdateGroupMemberRoleDto,
} from './dto/conversation.dto.js';

type UserLite = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
};

type MessageWithSender = {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'FILE' | 'SYSTEM';
  status: 'SENT' | 'REVOKED' | 'DELETED';
  content: unknown;
  sentAt: Date;
  sender: UserLite;
};

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  async listConversations(userId: string): Promise<ConversationSummary[]> {
    return this.findConversationSummaries(userId);
  }

  async syncConversations(
    userId: string,
    query: SyncConversationsQueryDto,
  ): Promise<ConversationSync> {
    return {
      conversations: await this.findConversationSummaries(userId, query.after),
      serverTime: new Date().toISOString(),
    };
  }

  private async findConversationSummaries(
    userId: string,
    updatedAfter?: string,
  ): Promise<ConversationSummary[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        ...(updatedAfter
          ? {
              updatedAt: {
                gt: new Date(updatedAfter),
              },
            }
          : {}),
        members: {
          some: {
            userId,
            leftAt: null,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          where: {
            deletions: {
              none: {
                userId,
              },
            },
          },
          orderBy: {
            sentAt: 'desc',
          },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    const unreadCounts = await Promise.all(
      conversations.map((conversation) =>
        this.prisma.messageReceipt.count({
          where: {
            userId,
            readAt: null,
            message: {
              conversationId: conversation.id,
            },
          },
        }),
      ),
    );

    return conversations
      .map((conversation, index) => {
        const selfMember = conversation.members.find((member) => member.userId === userId);
        const peer =
          conversation.type === 'DIRECT'
            ? (conversation.members.find((member) => member.userId !== userId)?.user ?? null)
            : null;
        const lastMessage = conversation.messages[0]
          ? this.toChatMessage(conversation.messages[0] as MessageWithSender, userId)
          : null;

        return {
          id: conversation.id,
          type: conversation.type,
          title: this.resolveConversationTitle(conversation, userId, peer),
          avatarUrl: conversation.avatarUrl || peer?.avatarUrl || null,
          peer,
          lastMessage,
          unreadCount: unreadCounts[index] ?? 0,
          pinnedAt: selfMember?.pinnedAt?.toISOString() ?? null,
          mutedAt: selfMember?.mutedAt?.toISOString() ?? null,
          updatedAt: conversation.updatedAt.toISOString(),
        };
      })
      .sort((a, b) => {
        const pinnedDiff = Number(Boolean(b.pinnedAt)) - Number(Boolean(a.pinnedAt));

        if (pinnedDiff !== 0) {
          return pinnedDiff;
        }

        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }

  async createDirectConversation(
    userId: string,
    dto: CreateDirectConversationDto,
  ): Promise<ConversationSummary> {
    const targetUser = await this.findTargetUser(dto);

    if (targetUser.id === userId) {
      throw new BadRequestException('Cannot create a conversation with yourself.');
    }

    const existingConversation = await this.prisma.conversation.findFirst({
      where: {
        type: 'DIRECT',
        members: {
          some: {
            userId,
            leftAt: null,
          },
        },
        AND: [
          {
            members: {
              some: {
                userId: targetUser.id,
                leftAt: null,
              },
            },
          },
        ],
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          where: {
            deletions: {
              none: {
                userId,
              },
            },
          },
          orderBy: {
            sentAt: 'desc',
          },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (existingConversation) {
      return this.toConversationSummary(existingConversation, userId);
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        type: 'DIRECT',
        members: {
          create: [
            {
              userId,
            },
            {
              userId: targetUser.id,
            },
          ],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          orderBy: {
            sentAt: 'desc',
          },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    return this.toConversationSummary(conversation, userId);
  }

  async createGroupConversation(
    userId: string,
    dto: CreateGroupConversationDto,
  ): Promise<ConversationSummary> {
    const memberUserIds = Array.from(
      new Set(dto.memberUserIds.map((memberUserId) => memberUserId.trim()).filter(Boolean)),
    ).filter((memberUserId) => memberUserId !== userId);

    if (memberUserIds.length === 0) {
      throw new BadRequestException('At least one contact is required.');
    }

    const contacts = await this.prisma.contact.findMany({
      where: {
        ownerId: userId,
        targetId: {
          in: memberUserIds,
        },
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (contacts.length !== memberUserIds.length) {
      throw new BadRequestException('Group members must be your contacts.');
    }

    const title =
      dto.title?.trim() || contacts.map((contact) => contact.target.nickname).join('、');

    const conversation = await this.prisma.conversation.create({
      data: {
        type: 'GROUP',
        title: title.slice(0, 32),
        members: {
          create: [
            {
              userId,
              role: 'OWNER',
            },
            ...memberUserIds.map((memberUserId) => ({
              userId: memberUserId,
              role: 'MEMBER' as const,
            })),
          ],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          orderBy: {
            sentAt: 'desc',
          },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    return this.toConversationSummary(conversation, userId);
  }

  async getConversationDetail(userId: string, conversationId: string): Promise<ConversationDetail> {
    const conversation = await this.findConversationDetailOrThrow(userId, conversationId);
    const summary = this.toConversationSummary(conversation, userId);
    const activeMembers = conversation.members.filter((member) => !member.leftAt);

    return {
      ...summary,
      members: activeMembers.map((member) => ({
        id: member.id,
        joinedAt: member.joinedAt.toISOString(),
        role: member.role,
        isSelf: member.userId === userId,
        user: member.user,
      })),
      memberCount: activeMembers.length,
    };
  }

  async updateConversation(
    userId: string,
    conversationId: string,
    dto: UpdateConversationDto,
  ): Promise<ConversationDetail> {
    await this.assertGroupManager(userId, conversationId);

    const title = dto.title?.trim();

    if (!title) {
      throw new BadRequestException('Group title is required.');
    }

    await this.prisma.conversation.update({
      where: {
        id: conversationId,
      },
      data: {
        title,
      },
    });

    await this.createSystemMessage(userId, conversationId, `群名称已修改为「${title}」`);

    return this.getConversationDetail(userId, conversationId);
  }

  async leaveConversation(userId: string, conversationId: string) {
    const conversation = await this.findConversationDetailOrThrow(userId, conversationId);

    if (conversation.type !== 'GROUP') {
      throw new BadRequestException('Direct conversations cannot be left.');
    }

    const selfMember = conversation.members.find((member) => member.userId === userId);

    await this.prisma.$transaction(async (tx) => {
      await tx.conversationMember.update({
        where: {
          conversationId_userId: {
            conversationId,
            userId,
          },
        },
        data: {
          leftAt: new Date(),
        },
      });

      if (selfMember?.role === 'OWNER') {
        const nextOwner = conversation.members.find((member) => member.userId !== userId);

        if (nextOwner) {
          await tx.conversationMember.update({
            where: {
              id: nextOwner.id,
            },
            data: {
              role: 'OWNER',
            },
          });
        }
      }

      await tx.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });
    });

    return {
      success: true,
    };
  }

  async updateConversationSettings(
    userId: string,
    conversationId: string,
    dto: UpdateConversationSettingsDto,
  ): Promise<ConversationSummary> {
    await this.assertMembership(userId, conversationId);

    const member = await this.prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      data: {
        ...(dto.pinned === undefined
          ? {}
          : {
              pinnedAt: dto.pinned ? new Date() : null,
            }),
        ...(dto.muted === undefined
          ? {}
          : {
              mutedAt: dto.muted ? new Date() : null,
            }),
      },
      include: {
        conversation: {
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    nickname: true,
                    avatarUrl: true,
                  },
                },
              },
            },
            messages: {
              where: {
                deletions: {
                  none: {
                    userId,
                  },
                },
              },
              orderBy: {
                sentAt: 'desc',
              },
              take: 1,
              include: {
                sender: {
                  select: {
                    id: true,
                    nickname: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return {
      ...this.toConversationSummary(member.conversation, userId),
      pinnedAt: member.pinnedAt?.toISOString() ?? null,
      mutedAt: member.mutedAt?.toISOString() ?? null,
    };
  }

  async addGroupMembers(
    userId: string,
    conversationId: string,
    dto: AddGroupMembersDto,
  ): Promise<ConversationDetail> {
    await this.assertGroupManager(userId, conversationId);
    const memberUserIds = Array.from(
      new Set(dto.memberUserIds.map((memberUserId) => memberUserId.trim()).filter(Boolean)),
    ).filter((memberUserId) => memberUserId !== userId);

    if (memberUserIds.length === 0) {
      throw new BadRequestException('At least one member is required.');
    }

    const contacts = await this.prisma.contact.findMany({
      where: {
        ownerId: userId,
        targetId: {
          in: memberUserIds,
        },
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
          },
        },
      },
    });

    if (contacts.length !== memberUserIds.length) {
      throw new BadRequestException('New members must be your contacts.');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const memberUserId of memberUserIds) {
        await tx.conversationMember.upsert({
          where: {
            conversationId_userId: {
              conversationId,
              userId: memberUserId,
            },
          },
          create: {
            conversationId,
            userId: memberUserId,
            role: 'MEMBER',
          },
          update: {
            leftAt: null,
            role: 'MEMBER',
          },
        });
      }

      await tx.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });
    });

    await this.createSystemMessage(userId, conversationId, '有新成员加入群聊');

    return this.getConversationDetail(userId, conversationId);
  }

  async removeGroupMember(userId: string, conversationId: string, memberUserId: string) {
    const manager = await this.assertGroupManager(userId, conversationId);

    if (memberUserId === userId) {
      throw new BadRequestException('Use leave group instead.');
    }

    const target = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: memberUserId,
        },
      },
    });

    if (!target || target.leftAt) {
      throw new NotFoundException('Group member not found.');
    }

    if (target.role === 'OWNER' || (target.role === 'ADMIN' && manager.role !== 'OWNER')) {
      throw new ForbiddenException('You cannot remove this member.');
    }

    await this.prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: memberUserId,
        },
      },
      data: {
        leftAt: new Date(),
      },
    });

    await this.prisma.conversation.update({
      where: {
        id: conversationId,
      },
      data: {
        updatedAt: new Date(),
      },
    });

    await this.createSystemMessage(userId, conversationId, '有成员被移出群聊');

    return {
      success: true,
    };
  }

  async updateGroupMemberRole(
    userId: string,
    conversationId: string,
    memberUserId: string,
    dto: UpdateGroupMemberRoleDto,
  ): Promise<ConversationDetail> {
    const owner = await this.assertGroupOwner(userId, conversationId);

    if (memberUserId === userId && dto.role !== 'OWNER') {
      throw new BadRequestException('Transfer ownership before changing your role.');
    }

    const target = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId: memberUserId,
        },
      },
    });

    if (!target || target.leftAt) {
      throw new NotFoundException('Group member not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.role === 'OWNER') {
        await tx.conversationMember.update({
          where: {
            id: owner.id,
          },
          data: {
            role: 'ADMIN',
          },
        });
      }

      await tx.conversationMember.update({
        where: {
          id: target.id,
        },
        data: {
          role: dto.role,
        },
      });
    });

    await this.createSystemMessage(userId, conversationId, '群成员权限已更新');

    return this.getConversationDetail(userId, conversationId);
  }

  async listMessages(
    userId: string,
    conversationId: string,
    query: ListMessagesQueryDto,
  ): Promise<MessagePage> {
    await this.assertMembership(userId, conversationId);
    const limit = query.limit ?? 30;

    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        deletions: {
          none: {
            userId,
          },
        },
        ...(query.beforeSentAt
          ? {
              sentAt: {
                lt: new Date(query.beforeSentAt),
              },
            }
          : {}),
        ...(query.afterSentAt
          ? {
              sentAt: {
                gt: new Date(query.afterSentAt),
              },
            }
          : {}),
      },
      orderBy: {
        sentAt: query.afterSentAt ? 'asc' : 'desc',
      },
      take: limit + 1,
      include: {
        sender: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
          },
        },
      },
    });
    const hasMore = messages.length > limit;
    const pageItems = query.afterSentAt
      ? messages.slice(0, limit)
      : messages.slice(0, limit).reverse();

    const lastMessage = pageItems[pageItems.length - 1];

    if (lastMessage) {
      const now = new Date();

      await this.prisma.conversationReadState.upsert({
        where: {
          conversationId_userId: {
            conversationId,
            userId,
          },
        },
        create: {
          conversationId,
          userId,
          lastReadAt: now,
          lastReadMessageId: lastMessage.id,
        },
        update: {
          lastReadAt: now,
          lastReadMessageId: lastMessage.id,
        },
      });

      await this.prisma.messageReceipt.updateMany({
        where: {
          userId,
          readAt: null,
          message: {
            conversationId,
          },
        },
        data: {
          deliveredAt: now,
          readAt: now,
        },
      });
    }

    return {
      items: pageItems.map((message) => this.toChatMessage(message as MessageWithSender, userId)),
      hasMore,
      nextBeforeSentAt: hasMore ? (pageItems[0]?.sentAt.toISOString() ?? null) : null,
    };
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<ChatMessage> {
    const members = await this.assertMembership(userId, conversationId);
    const type = dto.type ?? 'TEXT';
    const content = this.buildMessageContent(dto, type);

    const message = await this.prisma.$transaction(async (tx) => {
      const createdMessage = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          clientMessageId: dto.clientMessageId,
          type,
          content,
        },
        include: {
          sender: {
            select: {
              id: true,
              nickname: true,
              avatarUrl: true,
            },
          },
        },
      });

      const receiverIds = members
        .filter((member) => member.userId !== userId)
        .map((member) => member.userId);

      if (receiverIds.length > 0) {
        await tx.messageReceipt.createMany({
          data: receiverIds.map((receiverId) => ({
            messageId: createdMessage.id,
            userId: receiverId,
            deliveredAt: null,
          })),
        });
      }

      await tx.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      return createdMessage;
    });

    const chatMessage = this.toChatMessage(message as MessageWithSender, userId);
    const receiverIds = members
      .filter((member) => member.userId !== userId)
      .map((member) => member.userId);

    this.realtimeService.emitMessageCreated(
      receiverIds,
      this.toChatMessage(message as MessageWithSender, ''),
    );

    return chatMessage;
  }

  async revokeMessage(
    userId: string,
    conversationId: string,
    messageId: string,
  ): Promise<ChatMessage> {
    await this.assertMembership(userId, conversationId);

    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
      include: {
        sender: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    if (message.senderId !== userId) {
      throw new ForbiddenException('Only the sender can revoke this message.');
    }

    const revokedMessage = await this.prisma.message.update({
      where: {
        id: messageId,
      },
      data: {
        status: 'REVOKED',
        content: {
          text: '消息已撤回',
        },
      },
      include: {
        sender: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
          },
        },
      },
    });

    const members = await this.assertMembership(userId, conversationId);
    this.realtimeService.emitMessageUpdated(
      members.filter((member) => member.userId !== userId).map((member) => member.userId),
      this.toChatMessage(revokedMessage as MessageWithSender, ''),
    );

    return this.toChatMessage(revokedMessage as MessageWithSender, userId);
  }

  async deleteMessageForMe(userId: string, conversationId: string, messageId: string) {
    await this.assertMembership(userId, conversationId);

    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    await this.prisma.messageDeletion.upsert({
      where: {
        messageId_userId: {
          messageId,
          userId,
        },
      },
      create: {
        messageId,
        userId,
      },
      update: {},
    });

    return {
      success: true,
    };
  }

  private async createSystemMessage(userId: string, conversationId: string, text: string) {
    const members = await this.assertMembership(userId, conversationId);

    const message = await this.prisma.$transaction(async (tx) => {
      const createdMessage = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          type: 'SYSTEM',
          content: {
            text,
          },
        },
        include: {
          sender: {
            select: {
              id: true,
              nickname: true,
              avatarUrl: true,
            },
          },
        },
      });

      const receiverIds = members
        .filter((member) => member.userId !== userId)
        .map((member) => member.userId);

      if (receiverIds.length > 0) {
        await tx.messageReceipt.createMany({
          data: receiverIds.map((receiverId) => ({
            messageId: createdMessage.id,
            userId: receiverId,
            deliveredAt: null,
          })),
        });
      }

      await tx.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      return createdMessage;
    });

    this.realtimeService.emitMessageCreated(
      members.filter((member) => member.userId !== userId).map((member) => member.userId),
      this.toChatMessage(message as MessageWithSender, ''),
    );
  }

  private async findConversationDetailOrThrow(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        members: {
          some: {
            userId,
            leftAt: null,
          },
        },
      },
      include: {
        members: {
          where: {
            leftAt: null,
          },
          orderBy: {
            joinedAt: 'asc',
          },
          include: {
            user: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          orderBy: {
            sentAt: 'desc',
          },
          take: 1,
          include: {
            sender: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    return conversation;
  }

  private buildMessageContent(
    dto: SendMessageDto,
    type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'FILE' | 'SYSTEM',
  ) {
    if (type === 'TEXT' || type === 'SYSTEM') {
      const text = dto.text?.trim();

      if (!text) {
        throw new BadRequestException('Message text is required.');
      }

      return {
        text,
      };
    }

    if (!dto.url?.trim()) {
      throw new BadRequestException('Media url is required.');
    }

    return {
      text: dto.text?.trim() || undefined,
      url: dto.url.trim(),
      fileName: dto.fileName?.trim() || undefined,
      mimeType: dto.mimeType?.trim() || undefined,
      size: dto.size,
      duration: dto.duration,
    };
  }

  private async findTargetUser(dto: CreateDirectConversationDto): Promise<UserLite> {
    if (dto.userId) {
      const user = await this.prisma.user.findUnique({
        where: {
          id: dto.userId,
        },
        select: {
          id: true,
          nickname: true,
          avatarUrl: true,
        },
      });

      if (!user) {
        throw new NotFoundException('Target user not found.');
      }

      return user;
    }

    const account = dto.account?.trim().toLowerCase();

    if (!account) {
      throw new BadRequestException('account or userId is required.');
    }

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          {
            email: account,
          },
          {
            mobile: account,
          },
        ],
      },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Target user not found.');
    }

    return user;
  }

  private async assertMembership(userId: string, conversationId: string) {
    const members = await this.prisma.conversationMember.findMany({
      where: {
        conversationId,
        leftAt: null,
      },
    });

    if (members.length === 0) {
      throw new NotFoundException('Conversation not found.');
    }

    if (!members.some((member) => member.userId === userId)) {
      throw new ForbiddenException('You are not a member of this conversation.');
    }

    return members;
  }

  private async assertGroupManager(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: {
        id: conversationId,
      },
      include: {
        members: {
          where: {
            userId,
            leftAt: null,
          },
        },
      },
    });

    if (!conversation || conversation.type !== 'GROUP') {
      throw new NotFoundException('Group conversation not found.');
    }

    const member = conversation.members[0];

    if (!member) {
      throw new ForbiddenException('You are not a member of this group.');
    }

    if (member.role !== 'OWNER' && member.role !== 'ADMIN') {
      throw new ForbiddenException('Only group managers can do this.');
    }

    return member;
  }

  private async assertGroupOwner(userId: string, conversationId: string) {
    const member = await this.assertGroupManager(userId, conversationId);

    if (member.role !== 'OWNER') {
      throw new ForbiddenException('Only the group owner can do this.');
    }

    return member;
  }

  private toConversationSummary(
    conversation: {
      id: string;
      type: 'DIRECT' | 'GROUP';
      title: string | null;
      avatarUrl: string | null;
      updatedAt: Date;
      members: Array<{
        userId: string;
        pinnedAt?: Date | null;
        mutedAt?: Date | null;
        user: UserLite;
      }>;
      messages: MessageWithSender[];
    },
    userId: string,
  ): ConversationSummary {
    const selfMember = conversation.members.find((member) => member.userId === userId);
    const peer =
      conversation.type === 'DIRECT'
        ? (conversation.members.find((member) => member.userId !== userId)?.user ?? null)
        : null;
    const lastMessage = conversation.messages[0]
      ? this.toChatMessage(conversation.messages[0], userId)
      : null;

    return {
      id: conversation.id,
      type: conversation.type,
      title: this.resolveConversationTitle(conversation, userId, peer),
      avatarUrl: conversation.avatarUrl || peer?.avatarUrl || null,
      peer,
      lastMessage,
      unreadCount: 0,
      pinnedAt: selfMember?.pinnedAt?.toISOString() ?? null,
      mutedAt: selfMember?.mutedAt?.toISOString() ?? null,
      updatedAt: conversation.updatedAt.toISOString(),
    };
  }

  private resolveConversationTitle(
    conversation: {
      type: 'DIRECT' | 'GROUP';
      title: string | null;
      members: Array<{
        userId: string;
        user: UserLite;
      }>;
    },
    userId: string,
    peer: UserLite | null,
  ) {
    if (conversation.title) {
      return conversation.title;
    }

    if (conversation.type === 'DIRECT') {
      return peer?.nickname || '会话';
    }

    const memberNames = conversation.members
      .filter((member) => member.userId !== userId)
      .map((member) => member.user.nickname);

    return memberNames.length ? memberNames.join('、').slice(0, 32) : '群聊';
  }

  private toChatMessage(message: MessageWithSender, userId: string): ChatMessage {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      senderNickname: message.sender.nickname,
      type: message.type,
      status: message.status,
      content: message.content as MessageContent,
      sentAt: message.sentAt.toISOString(),
      isMine: message.senderId === userId,
    };
  }
}
