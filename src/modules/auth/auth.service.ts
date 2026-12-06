import { AuthUser } from '@/common/interfaces/auth-user.interface';
import { toPositiveInt } from '@/common/tools/tool';
import { PrismaService } from '@/database/prisma.service';
import { User } from '@/generated/prisma/client';
import { HttpService } from '@nestjs/axios';
import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { createHash, randomBytes } from 'node:crypto';
import { lastValueFrom } from 'rxjs';
import { UserService } from '../user/user.service';
import { SignInfo, TokenPair } from './dto/sign-info.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
/** JWT_SECRET 最短长度（HS256） */
const MIN_JWT_SECRET_LENGTH = 32;

/** 签发会话时记录的客户端信息 */
export interface SessionContext {
  deviceInfo?: string;
  ip?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly wechatAppId: string;
  private readonly wechatSecret: string;
  private readonly googleClientId: string;
  private readonly googleClient: OAuth2Client;
  private readonly jwtIssuer: string;
  private readonly jwtAudience: string;
  private readonly jwtSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;
  private readonly refreshAbsoluteTtlDays: number;
  private readonly refreshGraceSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.wechatAppId = this.configService.get('WECHAT_APPID', '');
    this.wechatSecret = this.configService.get('WECHAT_SECRET', '');
    this.googleClientId = this.configService.get('GOOGLE_CLIENT_ID', '');
    this.googleClient = new OAuth2Client(this.googleClientId);

    this.jwtIssuer = this.configService.get('JWT_ISSUER', '');
    this.jwtAudience = this.configService.get('JWT_AUDIENCE', '');
    this.jwtSecret = this.configService.get('JWT_SECRET', '');
    if (this.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
      // 启动即失败，避免用弱密钥签发 token
      throw new Error(
        `JWT_SECRET 未配置或长度不足 ${MIN_JWT_SECRET_LENGTH} 位，请检查环境变量`,
      );
    }

    this.accessTtlSeconds = toPositiveInt(
      this.configService.get('JWT_ACCESS_TTL_SECONDS'),
      900,
    );
    this.refreshTtlDays = toPositiveInt(
      this.configService.get('REFRESH_TOKEN_TTL_DAYS'),
      30,
    );
    this.refreshAbsoluteTtlDays = toPositiveInt(
      this.configService.get('REFRESH_TOKEN_ABSOLUTE_TTL_DAYS'),
      90,
    );
    this.refreshGraceSeconds = toPositiveInt(
      this.configService.get('REFRESH_TOKEN_GRACE_SECONDS'),
      60,
    );
  }

  async signUpWechat(
    code: string,
    context: SessionContext = {},
  ): Promise<SignInfo> {
    if (code == null || code === '') {
      throw new BadRequestException('微信授权码不能为空');
    }
    const { openid } = await this.getWechatTokenByCode(code);
    if (openid == null || openid === '') {
      throw new UnauthorizedException('微信授权失败');
    }

    let user = await this.userService.findByWechatOpenId(openid);
    const newUser = !user;
    if (!user) {
      // 可能是微信权限太低了，取不到昵称和unionid
      user = await this.userService.create({
        wechatOpenid: openid,
        googleOpenid: null,
      });
    }

    const tokens = await this.createSession(user, context);
    return { ...tokens, newUser };
  }

  async signUpGoogle(
    idToken: string,
    context: SessionContext = {},
  ): Promise<SignInfo> {
    // 验证 Google token
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: this.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid Google token');
    }
    const googleOpenid = payload.sub;

    let user = await this.userService.findByGoogleOpenId(googleOpenid);
    const newUser = !user;
    if (!user) {
      user = await this.userService.create({
        wechatOpenid: null,
        googleOpenid: googleOpenid,
      });
    }

    const tokens = await this.createSession(user, context);
    return { ...tokens, newUser };
  }

  /**
   * 用 refresh token 换取新的 access token + refresh token（轮换）。
   */
  async refresh(
    refreshToken: string,
    context: SessionContext = {},
  ): Promise<TokenPair> {
    const now = new Date();
    const tokenHash = this.hashRefreshToken(refreshToken);

    const session = await this.prisma.userSession.findFirst({
      where: {
        OR: [{ refreshTokenHash: tokenHash }, { previousTokenHash: tokenHash }],
        revokedAt: null,
      },
    });

    if (!session) {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }

    if (
      session.expiresAt.getTime() <= now.getTime() ||
      session.absoluteExpiresAt.getTime() <= now.getTime()
    ) {
      await this.revokeSessionById(session.id);
      throw new UnauthorizedException('登录已过期，请重新登录');
    }

    const isPreviousToken = session.refreshTokenHash !== tokenHash;
    if (
      isPreviousToken &&
      (session.previousTokenExpiresAt == null ||
        session.previousTokenExpiresAt.getTime() <= now.getTime())
    ) {
      // 宽限期外重放旧的 refresh token：视为 token 泄露，吊销整个会话
      await this.revokeSessionById(session.id);
      throw new UnauthorizedException('登录状态异常，请重新登录');
    }

    const newRefreshToken = this.generateRefreshToken();
    const expiresAt = new Date(
      Math.min(
        now.getTime() + this.refreshTtlDays * DAY_MS,
        session.absoluteExpiresAt.getTime(),
      ),
    );

    // 条件更新保证并发刷新只有一个成功，避免同一 token 轮换出两条可用链
    const updated = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        // 固定读取时的当前 token，保证并发轮换只有一个能成功
        refreshTokenHash: session.refreshTokenHash,
        ...(isPreviousToken ? { previousTokenHash: tokenHash } : {}),
      },
      data: {
        refreshTokenHash: this.hashRefreshToken(newRefreshToken),
        previousTokenHash: tokenHash,
        // 从当前 token 轮换时开启新的宽限期；宽限期内重放旧 token 不延长宽限
        ...(isPreviousToken
          ? {}
          : {
              previousTokenExpiresAt: new Date(
                now.getTime() + this.refreshGraceSeconds * 1000,
              ),
            }),
        expiresAt,
        lastUsedAt: now,
        ...(context.deviceInfo
          ? { deviceInfo: context.deviceInfo.slice(0, 1000) }
          : {}),
        ...(context.ip ? { ip: context.ip.slice(0, 64) } : {}),
      },
    });

    if (updated.count === 0) {
      // 并发刷新时后到的请求：拒绝，客户端重新登录/重试
      throw new UnauthorizedException('登录状态异常，请重新登录');
    }

    const accessToken = await this.signAccessToken(session.userId, session.id);
    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  /** 吊销单个会话（退出登录） */
  async revokeSession(userId: bigint, sessionId: bigint): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** 吊销用户全部会话（退出全部设备） */
  async revokeAllSessions(userId: bigint): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async revokeSessionById(sessionId: bigint): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async createSession(
    user: User,
    context: SessionContext,
  ): Promise<TokenPair> {
    const now = Date.now();
    const absoluteExpiresAt = new Date(
      now + this.refreshAbsoluteTtlDays * DAY_MS,
    );
    const expiresAt = new Date(
      Math.min(now + this.refreshTtlDays * DAY_MS, absoluteExpiresAt.getTime()),
    );

    const refreshToken = this.generateRefreshToken();
    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.hashRefreshToken(refreshToken),
        deviceInfo: (context.deviceInfo ?? '').slice(0, 1000),
        ip: (context.ip ?? '').slice(0, 64),
        expiresAt,
        absoluteExpiresAt,
        lastUsedAt: new Date(now),
      },
    });

    const accessToken = await this.signAccessToken(user.id, session.id, {
      isWechatUser: user.wechatOpenid != null,
      isGoogleUser: user.googleOpenid != null,
    });
    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  /**
   * 构建我自己的JWT令牌（短效 access token）
   * @param user
   */
  private async signAccessToken(
    userId: bigint,
    sessionId: bigint,
    flags?: { isWechatUser: boolean; isGoogleUser: boolean },
  ): Promise<string> {
    return this.jwtService.signAsync<AuthUser>(
      {
        userId: userId.toString(),
        sid: sessionId.toString(),
        isWechatUser: flags?.isWechatUser,
        isGoogleUser: flags?.isGoogleUser,
      },
      {
        algorithm: 'HS256',
        audience: this.jwtAudience,
        issuer: this.jwtIssuer,
        expiresIn: this.accessTtlSeconds,
        secret: this.jwtSecret,
      },
    );
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async getWechatTokenByCode(code: string) {
    // 拿 code 换 token
    const tokenUrl = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${this.wechatAppId}&secret=${this.wechatSecret}&code=${code}&grant_type=authorization_code`;
    const tokenRes = await lastValueFrom(
      this.httpService.get<{
        access_token?: string;
        openid?: string;
        errcode: number;
      }>(tokenUrl),
    );
    if (tokenRes.data.errcode > 0) {
      this.logger.error(tokenRes.data);
      throw new UnauthorizedException(
        `微信授权失败 code=${code} wechatAppId=${this.wechatAppId}`,
      );
    }
    return {
      accessToken: tokenRes.data.access_token,
      openid: tokenRes.data.openid,
    };
  }
}
