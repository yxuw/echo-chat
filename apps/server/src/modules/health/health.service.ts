import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  getHealth() {
    return {
      name: 'EchoChat',
      status: 'ok' as const,
      timestamp: new Date().toISOString(),
    };
  }
}
