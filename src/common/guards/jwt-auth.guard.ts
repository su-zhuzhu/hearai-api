import { UserService } from '@/modules/user/user.service';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwtIssuer: string;
  private readonly jwtAudience: string;
  private readonly jwtSecret: string;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private reflector: Reflector,
    private readonly userService: UserService,
    private readonly configService: ConfigService,
  ) {
    this.jwtIssuer = this.configService.get('JWT_ISSUER', '');
    this.jwtAudience = this.configService.get('JWT_AUDIENCE', '');
    this.jwtSecret = this.configService.get('JWT_SECRET', '');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('未登录，请先登录');
    }

    let payload: AuthUser;
    try {
      payload = await this.jwtService.verifyAsync<AuthUser>(token, {
        algorithms: ['HS256'],
        issuer: this.jwtIssuer,
        audience: this.jwtAudience,
        secret: this.jwtSecret,
      });
      if (!payload?.userId || !payload?.sid) {
        // 旧 token 没有 sid，无法关联会话，按过期处理
        throw new UnauthorizedException('登录已过期，请重新登录');
      }
    } catch {
      // 只有 token 本身的问题才是 401
      throw new UnauthorizedException('登录已过期，请重新登录');
    }

    // Session 是否被吊销
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: BigInt(payload.sid),
        userId: BigInt(payload.userId),
        revokedAt: null,
      },
      select: { id: true },
    });
    if (!session) throw new UnauthorizedException('登录已失效');

    request['user'] = payload;
    return true;
  }

  private extractToken(request: Request): string | undefined {
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    return undefined;
  }
}
