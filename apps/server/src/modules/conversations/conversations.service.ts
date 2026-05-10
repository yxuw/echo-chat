import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ChatMessage, ConversationSummary, MessageContent } from '@echochat/shared';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { CreateDirectConversationDto, SendTextMessageDto } from './dto/conversation.dto.js';

type UserLite = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
};

type MessageWithSender = {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'SYSTEM';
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
    const conversations = await this.prisma.conversation.findMany({
      where: {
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

    return conversations.map((conversation, index) => {
      const peer = conversation.members.find((member) => member.userId !== userId)?.user ?? null;
      const lastMessage = conversation.messages[0]
        ? this.toChatMessage(conversation.messages[0] as MessageWithSender, userId)
        : null;

      return {
        id: conversation.id,
        type: conversation.type,
        title: conversation.title || peer?.nickname || '会话',
        avatarUrl: conversation.avatarUrl || peer?.avatarUrl || null,
        peer,
        lastMessage,
        unreadCount: unreadCounts[index] ?? 0,
        updatedAt: conversation.updatedAt.toISOString(),
      };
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

  async listMessages(userId: string, conversationId: string): Promise<ChatMessage[]> {
    await this.assertMembership(userId, conversationId);

    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
      },
      orderBy: {
        sentAt: 'asc',
      },
      take: 50,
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

    const lastMessage = messages[messages.length - 1];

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

    return messages.map((message) => this.toChatMessage(message as MessageWithSender, userId));
  }

  async sendTextMessage(
    userId: string,
    conversationId: string,
    dto: SendTextMessageDto,
  ): Promise<ChatMessage> {
    const members = await this.assertMembership(userId, conversationId);

    const message = await this.prisma.$transaction(async (tx) => {
      const createdMessage = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          clientMessageId: dto.clientMessageId,
          type: 'TEXT',
          content: {
            text: dto.text.trim(),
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

  private toConversationSummary(
    conversation: {
      id: string;
      type: 'DIRECT' | 'GROUP';
      title: string | null;
      avatarUrl: string | null;
      updatedAt: Date;
      members: Array<{
        userId: string;
        user: UserLite;
      }>;
      messages: MessageWithSender[];
    },
    userId: string,
  ): ConversationSummary {
    const peer = conversation.members.find((member) => member.userId !== userId)?.user ?? null;
    const lastMessage = conversation.messages[0]
      ? this.toChatMessage(conversation.messages[0], userId)
      : null;

    return {
      id: conversation.id,
      type: conversation.type,
      title: conversation.title || peer?.nickname || '会话',
      avatarUrl: conversation.avatarUrl || peer?.avatarUrl || null,
      peer,
      lastMessage,
      unreadCount: 0,
      updatedAt: conversation.updatedAt.toISOString(),
    };
  }

  private toChatMessage(message: MessageWithSender, userId: string): ChatMessage {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      senderNickname: message.sender.nickname,
      type: message.type,
      content: message.content as MessageContent,
      sentAt: message.sentAt.toISOString(),
      isMine: message.senderId === userId,
    };
  }
}
