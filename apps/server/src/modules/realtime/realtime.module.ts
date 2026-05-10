import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RealtimeService } from './realtime.service.js';

@Module({
  imports: [JwtModule.register({})],
  providers: [RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
