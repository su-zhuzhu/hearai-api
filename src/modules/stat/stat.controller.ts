import { Public } from '@/common/decorators/public.decorator';
import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { StatInfoDto } from './dto/stat.dto';
import { StatService } from './stat.service';
import { CacheInterceptor, CacheTTL } from '@nestjs/cache-manager';

@Controller('api/stats')
export class StatController {
  constructor(private readonly statService: StatService) {}

  @Public()
  @UseInterceptors(CacheInterceptor)
  // 缓存1天
  @CacheTTL(1000 * 3600 * 24)
  @Get('info')
  async getStatInfo(): Promise<StatInfoDto> {
    return this.statService.getStatInfo();
  }
}
