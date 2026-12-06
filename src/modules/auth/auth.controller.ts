import { CurrUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import type { AuthUser } from '@/common/interfaces/auth-user.interface';
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { UserService } from '../user/user.service';
import { AuthService, SessionContext } from './auth.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SignInfo, TokenPair } from './dto/sign-info.dto';

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {}

  @Post('sign-in')
  async signIn(
    @Body()
    body: {
      deviceInfo: string;
    },
    @CurrUser() authUser: AuthUser,
  ): Promise<void> {
    await this.userService.onUserLogin(
      BigInt(authUser.userId),
      body.deviceInfo,
    );
  }

  @UseGuards(ThrottlerGuard)
  @Public()
  @Post('sign-up-wechat')
  async signUpWechat(
    @Body()
    body: {
      code: string;
    },
    @Req() req: Request,
  ): Promise<SignInfo> {
    return this.authService.signUpWechat(body.code, this.sessionContext(req));
  }

  @UseGuards(ThrottlerGuard)
  @Public()
  @Post('sign-up-google')
  async signUpGoogle(
    @Body()
    body: {
      idToken: string;
    },
    @Req() req: Request,
  ): Promise<SignInfo> {
    return this.authService.signUpGoogle(
      body.idToken,
      this.sessionContext(req),
    );
  }

  /** 用 refresh token 换取新的令牌对（refresh token 轮换） */
  @UseGuards(ThrottlerGuard)
  @Public()
  @Post('refresh')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
  ): Promise<TokenPair> {
    return this.authService.refresh(dto.refreshToken, this.sessionContext(req));
  }

  /** 退出当前设备 */
  @Post('logout')
  async logout(@CurrUser() authUser: AuthUser): Promise<void> {
    await this.authService.revokeSession(
      BigInt(authUser.userId),
      BigInt(authUser.sid),
    );
  }

  /** 退出全部设备 */
  @Post('logout-all')
  async logoutAll(@CurrUser() authUser: AuthUser): Promise<void> {
    await this.authService.revokeAllSessions(BigInt(authUser.userId));
  }

  private sessionContext(req: Request): SessionContext {
    return {
      deviceInfo: String(req.headers['user-agent'] ?? '').slice(0, 1000),
      ip: (req.ip ?? '').slice(0, 64),
    };
  }
}
