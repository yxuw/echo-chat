import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import type { RequestUser } from '../../common/auth/auth.types.js';
import { AddContactDto, SendContactRequestDto, UpdateContactDto } from './dto/contact.dto.js';
import { ContactsService } from './contacts.service.js';

@ApiTags('contacts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.contactsService.list(user.id);
  }

  @Post()
  add(@CurrentUser() user: RequestUser, @Body() dto: AddContactDto) {
    return this.contactsService.add(user.id, dto);
  }

  @Get('requests')
  listRequests(@CurrentUser() user: RequestUser) {
    return this.contactsService.listRequests(user.id);
  }

  @Post('requests')
  sendRequest(@CurrentUser() user: RequestUser, @Body() dto: SendContactRequestDto) {
    return this.contactsService.sendRequest(user.id, dto);
  }

  @Post('requests/:requestId/accept')
  acceptRequest(@CurrentUser() user: RequestUser, @Param('requestId') requestId: string) {
    return this.contactsService.acceptRequest(user.id, requestId);
  }

  @Post('requests/:requestId/reject')
  rejectRequest(@CurrentUser() user: RequestUser, @Param('requestId') requestId: string) {
    return this.contactsService.rejectRequest(user.id, requestId);
  }

  @Post('requests/:requestId/cancel')
  cancelRequest(@CurrentUser() user: RequestUser, @Param('requestId') requestId: string) {
    return this.contactsService.cancelRequest(user.id, requestId);
  }

  @Patch(':contactId')
  update(
    @CurrentUser() user: RequestUser,
    @Param('contactId') contactId: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.contactsService.update(user.id, contactId, dto);
  }

  @Delete(':contactId')
  remove(@CurrentUser() user: RequestUser, @Param('contactId') contactId: string) {
    return this.contactsService.remove(user.id, contactId);
  }

  @Post(':contactId/conversation')
  createConversation(@CurrentUser() user: RequestUser, @Param('contactId') contactId: string) {
    return this.contactsService.createConversation(user.id, contactId);
  }
}
