import { AuthUser } from '@/common/interfaces/auth-user.interface';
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
import type { StringValue } from 'ms';
import { lastValueFrom } from 'rxjs';
import { UserService } from '../user/user.service';
import { SignInfo } from './dto/sign-info.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly wechatAppId: string;
  private readonly wechatSecret: string;
  private readonly googleClientId: string;
  private readonly googleClient: OAuth2Client;
  private readonly jwtIssuer: string;
  private readonly jwtAudience: string;
  private readonly jwtExpiresIn: string;
  private readonly jwtSecret: string;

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
    this.jwtExpiresIn = this.configService.get('JWT_EXPIRES_IN', '');
    this.jwtSecret = this.configService.get('JWT_SECRET', '');
  }

  async signUpWechat(code: string): Promise<SignInfo> {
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

    const accessToken = await this.buildToken(user);
    return { accessToken, newUser };
  }

  async signUpGoogle(idToken: string): Promise<SignInfo> {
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

    const accessToken = await this.buildToken(user);
    return { accessToken, newUser };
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

  /**
   * 构建我自己的JWT令牌
   * @param user
   */
  private async buildToken(user: User): Promise<string> {
    return this.jwtService.signAsync<AuthUser>(
      {
        userId: user.id.toString(),
        isWechatUser: user.wechatOpenid != null,
        isGoogleUser: user.googleOpenid != null,
      },
      {
        algorithm: 'HS256',
        audience: this.jwtAudience,
        issuer: this.jwtIssuer,
        expiresIn: this.jwtExpiresIn as StringValue,
        secret: this.jwtSecret,
      },
    );
  }
}
