import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AUTH_COOKIE_NAME, IS_PUBLIC_KEY } from '../auth.constants.js';
import { toAuthUser, type AuthUser } from '../auth-user.js';

type AuthenticatedRequest = Request & {
  cookies?: Record<string, string | undefined>;
  user?: AuthUser;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      throw new UnauthorizedException('Authentication required.');
    }

    let subject: string;
    try {
      const payload = await this.jwtService.verifyAsync<{ sub?: unknown }>(
        token,
      );
      if (typeof payload.sub !== 'string') {
        throw new UnauthorizedException();
      }
      subject = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: subject },
    });
    if (!user?.isActive) {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    request.user = toAuthUser(user);
    return true;
  }
}
