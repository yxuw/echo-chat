import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { AuthModule } from '../auth/auth.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';

@Module({
  imports: [AuthModule, RealtimeModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, JwtAuthGuard],
  exports: [ConversationsService],
})
export class ConversationsModule {}
