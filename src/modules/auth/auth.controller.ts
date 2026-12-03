import { CurrUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import type { AuthUser } from '@/common/interfaces/auth-user.interface';
import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SignInfo } from './dto/sign-info.dto';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sign-in')
  async signIn(
    @Body()
    body: {
      deviceInfo: string;
    },
    @CurrUser() authUser: AuthUser,
  ): Promise<void> {
    await this.authService.signInById(BigInt(authUser.userId), body.deviceInfo);
  }

  @Public()
  @Post('sign-up-wechat')
  async signUpWechat(
    @Body()
    body: {
      code: string;
    },
  ): Promise<SignInfo> {
    return this.authService.signUpWechat(body.code);
  }

  @Public()
  @Post('sign-up-google')
  async signUpGoogle(
    @Body()
    body: {
      idToken: string;
    },
  ): Promise<SignInfo> {
    return this.authService.signUpGoogle(body.idToken);
  }
}
