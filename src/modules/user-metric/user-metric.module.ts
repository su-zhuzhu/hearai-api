import { Module } from '@nestjs/common';
import { UserMetricService } from './user-metric.service';
import { TrophyModule } from '../trophy/trophy.module';

@Module({
  imports: [TrophyModule],
  controllers: [],
  providers: [UserMetricService],
  exports: [UserMetricService],
})
export class UserMetricModule {}
