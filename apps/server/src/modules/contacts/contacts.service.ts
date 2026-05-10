import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { ContactRequestSummary, ContactSummary } from '@echochat/shared';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import type { AddContactDto, SendContactRequestDto, UpdateContactDto } from './dto/contact.dto.js';

type ContactWithTarget = {
  id: string;
  remark: string | null;
  createdAt: Date;
  target: {
    id: string;
    nickname: string;
    avatarUrl: string | null;
    email: string | null;
    mobile: string | null;
  };
};

type ContactRequestWithUsers = {
  id: string;
  requesterId: string;
  receiverId: string;
  message: string | null;
  remark: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELED';
  createdAt: Date;
  updatedAt: Date;
  handledAt: Date | null;
  requester: ContactWithTarget['target'];
  receiver: ContactWithTarget['target'];
};

@Injectable()
export class ContactsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: ConversationsService,
  ) {}

  async list(userId: string): Promise<ContactSummary[]> {
    const contacts = await this.prisma.contact.findMany({
      where: {
        ownerId: userId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            email: true,
            mobile: true,
          },
        },
      },
    });

    return contacts.map((contact) => this.toContactSummary(contact));
  }

  async add(userId: string, dto: AddContactDto): Promise<ContactSummary> {
    const account = dto.account.trim().toLowerCase();
    const target = await this.prisma.user.findFirst({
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
        email: true,
        mobile: true,
      },
    });

    if (!target) {
      throw new NotFoundException('Contact user not found.');
    }

    if (target.id === userId) {
      throw new BadRequestException('Cannot add yourself as a contact.');
    }

    const existing = await this.prisma.contact.findUnique({
      where: {
        ownerId_targetId: {
          ownerId: userId,
          targetId: target.id,
        },
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            email: true,
            mobile: true,
          },
        },
      },
    });

    if (existing) {
      if (dto.remark !== undefined) {
        const updatedContact = await this.prisma.contact.update({
          where: {
            id: existing.id,
          },
          data: {
            remark: dto.remark.trim() || null,
          },
          include: {
            target: {
              select: {
                id: true,
                nickname: true,
                avatarUrl: true,
                email: true,
                mobile: true,
              },
            },
          },
        });

        return this.toContactSummary(updatedContact);
      }

      return this.toContactSummary(existing);
    }

    const contact = await this.prisma.contact.create({
      data: {
        ownerId: userId,
        targetId: target.id,
        remark: dto.remark?.trim() || null,
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            email: true,
            mobile: true,
          },
        },
      },
    });

    return this.toContactSummary(contact);
  }

  async listRequests(userId: string): Promise<ContactRequestSummary[]> {
    const requests = await this.prisma.contactRequest.findMany({
      where: {
        OR: [
          {
            requesterId: userId,
          },
          {
            receiverId: userId,
          },
        ],
      },
      orderBy: {
        updatedAt: 'desc',
      },
      take: 100,
      include: this.contactRequestUserInclude(),
    });

    return requests.map((request) =>
      this.toContactRequestSummary(userId, request as ContactRequestWithUsers),
    );
  }

  async sendRequest(userId: string, dto: SendContactRequestDto): Promise<ContactRequestSummary> {
    const account = dto.account.trim().toLowerCase();
    const target = await this.prisma.user.findFirst({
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
        email: true,
        mobile: true,
      },
    });

    if (!target) {
      throw new NotFoundException('Contact user not found.');
    }

    if (target.id === userId) {
      throw new BadRequestException('Cannot send a contact request to yourself.');
    }

    const existingContact = await this.prisma.contact.findUnique({
      where: {
        ownerId_targetId: {
          ownerId: userId,
          targetId: target.id,
        },
      },
    });

    if (existingContact) {
      throw new BadRequestException('This user is already your contact.');
    }

    const reversePending = await this.prisma.contactRequest.findFirst({
      where: {
        requesterId: target.id,
        receiverId: userId,
        status: 'PENDING',
      },
      include: this.contactRequestUserInclude(),
    });

    if (reversePending) {
      return this.toContactRequestSummary(userId, reversePending as ContactRequestWithUsers);
    }

    const existingPending = await this.prisma.contactRequest.findFirst({
      where: {
        requesterId: userId,
        receiverId: target.id,
        status: 'PENDING',
      },
      include: this.contactRequestUserInclude(),
    });

    if (existingPending) {
      const request = await this.prisma.contactRequest.update({
        where: {
          id: existingPending.id,
        },
        data: {
          message: dto.message?.trim() || null,
          remark: dto.remark?.trim() || null,
        },
        include: this.contactRequestUserInclude(),
      });

      return this.toContactRequestSummary(userId, request as ContactRequestWithUsers);
    }

    const request = await this.prisma.contactRequest.create({
      data: {
        requesterId: userId,
        receiverId: target.id,
        message: dto.message?.trim() || null,
        remark: dto.remark?.trim() || null,
      },
      include: this.contactRequestUserInclude(),
    });

    return this.toContactRequestSummary(userId, request as ContactRequestWithUsers);
  }

  async acceptRequest(userId: string, requestId: string): Promise<ContactRequestSummary> {
    const request = await this.findIncomingPendingRequest(userId, requestId);
    const now = new Date();

    const updatedRequest = await this.prisma.$transaction(async (tx) => {
      const accepted = await tx.contactRequest.update({
        where: {
          id: requestId,
        },
        data: {
          status: 'ACCEPTED',
          handledAt: now,
        },
        include: this.contactRequestUserInclude(),
      });

      await tx.contact.upsert({
        where: {
          ownerId_targetId: {
            ownerId: request.requesterId,
            targetId: request.receiverId,
          },
        },
        create: {
          ownerId: request.requesterId,
          targetId: request.receiverId,
          remark: request.remark,
        },
        update: {
          ...(request.remark !== null
            ? {
                remark: request.remark,
              }
            : {}),
        },
      });

      await tx.contact.upsert({
        where: {
          ownerId_targetId: {
            ownerId: request.receiverId,
            targetId: request.requesterId,
          },
        },
        create: {
          ownerId: request.receiverId,
          targetId: request.requesterId,
        },
        update: {},
      });

      return accepted;
    });

    return this.toContactRequestSummary(userId, updatedRequest as ContactRequestWithUsers);
  }

  async rejectRequest(userId: string, requestId: string): Promise<ContactRequestSummary> {
    await this.findIncomingPendingRequest(userId, requestId);

    const request = await this.prisma.contactRequest.update({
      where: {
        id: requestId,
      },
      data: {
        status: 'REJECTED',
        handledAt: new Date(),
      },
      include: this.contactRequestUserInclude(),
    });

    return this.toContactRequestSummary(userId, request as ContactRequestWithUsers);
  }

  async cancelRequest(userId: string, requestId: string): Promise<ContactRequestSummary> {
    const request = await this.prisma.contactRequest.findFirst({
      where: {
        id: requestId,
        requesterId: userId,
        status: 'PENDING',
      },
    });

    if (!request) {
      throw new NotFoundException('Contact request not found.');
    }

    const updatedRequest = await this.prisma.contactRequest.update({
      where: {
        id: requestId,
      },
      data: {
        status: 'CANCELED',
        handledAt: new Date(),
      },
      include: this.contactRequestUserInclude(),
    });

    return this.toContactRequestSummary(userId, updatedRequest as ContactRequestWithUsers);
  }

  async update(userId: string, contactId: string, dto: UpdateContactDto): Promise<ContactSummary> {
    await this.assertContactOwner(userId, contactId);

    const contact = await this.prisma.contact.update({
      where: {
        id: contactId,
      },
      data: {
        remark: dto.remark?.trim() || null,
      },
      include: {
        target: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            email: true,
            mobile: true,
          },
        },
      },
    });

    return this.toContactSummary(contact);
  }

  async remove(userId: string, contactId: string) {
    await this.assertContactOwner(userId, contactId);
    await this.prisma.contact.delete({
      where: {
        id: contactId,
      },
    });

    return {
      success: true,
    };
  }

  async createConversation(userId: string, contactId: string) {
    const contact = await this.assertContactOwner(userId, contactId);

    return this.conversationsService.createDirectConversation(userId, {
      userId: contact.targetId,
    });
  }

  private async findIncomingPendingRequest(userId: string, requestId: string) {
    const request = await this.prisma.contactRequest.findFirst({
      where: {
        id: requestId,
        receiverId: userId,
        status: 'PENDING',
      },
    });

    if (!request) {
      throw new NotFoundException('Contact request not found.');
    }

    return request;
  }

  private async assertContactOwner(userId: string, contactId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: {
        id: contactId,
        ownerId: userId,
      },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found.');
    }

    return contact;
  }

  private contactRequestUserInclude() {
    return {
      requester: {
        select: {
          id: true,
          nickname: true,
          avatarUrl: true,
          email: true,
          mobile: true,
        },
      },
      receiver: {
        select: {
          id: true,
          nickname: true,
          avatarUrl: true,
          email: true,
          mobile: true,
        },
      },
    };
  }

  private toContactSummary(contact: ContactWithTarget): ContactSummary {
    return {
      id: contact.id,
      remark: contact.remark,
      createdAt: contact.createdAt.toISOString(),
      user: {
        id: contact.target.id,
        nickname: contact.target.nickname,
        avatarUrl: contact.target.avatarUrl,
        email: contact.target.email,
        mobile: contact.target.mobile,
      },
    };
  }

  private toContactRequestSummary(
    userId: string,
    request: ContactRequestWithUsers,
  ): ContactRequestSummary {
    const direction = request.receiverId === userId ? 'INCOMING' : 'OUTGOING';
    const user = direction === 'INCOMING' ? request.requester : request.receiver;

    return {
      id: request.id,
      direction,
      status: request.status,
      message: request.message,
      remark: request.remark,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
      handledAt: request.handledAt?.toISOString() ?? null,
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        email: user.email,
        mobile: user.mobile,
      },
    };
  }
}
