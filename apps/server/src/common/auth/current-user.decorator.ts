import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequestUser } from './auth.types.js';

type AuthenticatedRequest = {
  user?: RequestUser;
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestUser | undefined => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user;
  },
);
