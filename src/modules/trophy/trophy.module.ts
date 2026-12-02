import { Module } from '@nestjs/common';
import { TrophyService } from './trophy.service';
import { TrophyController } from './trophy.controller';

@Module({
  imports: [],
  controllers: [TrophyController],
  providers: [TrophyService],
  exports: [TrophyService],
})
export class TrophyModule {}
