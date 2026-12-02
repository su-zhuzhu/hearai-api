import { Module } from '@nestjs/common';
import { TrophyService } from './trophy.service';

@Module({
  imports: [],
  controllers: [],
  providers: [TrophyService],
  exports: [TrophyService],
})
export class TrophyModule {}
