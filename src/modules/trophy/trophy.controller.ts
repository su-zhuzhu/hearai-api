import { Controller, Get } from '@nestjs/common';
import { CurrUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/interfaces/auth-user.interface';
import { TrophyCount, TrophyDto } from './dto/trophy.dto';
import { TrophyService } from './trophy.service';

@Controller('api/trophies')
export class TrophyController {
  constructor(private readonly trophyService: TrophyService) {}

  @Get('count')
  async getMyTrophyCount(@CurrUser() authUser: AuthUser): Promise<TrophyCount> {
    return this.trophyService.getMyTrophyCount(BigInt(authUser.userId));
  }

  @Get()
  async getMyTrophies(@CurrUser() authUser: AuthUser): Promise<TrophyDto[]> {
    return this.trophyService.getMyTrophies(BigInt(authUser.userId));
  }
}
