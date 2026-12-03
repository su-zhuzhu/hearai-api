import { Module } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { ActivityController } from './activity.controller';
import { UserActivityService } from './user-activity.service';

@Module({
  imports: [],
  controllers: [ActivityController],
  providers: [ActivityService, UserActivityService],
  exports: [UserActivityService],
})
export class ActivityModule {}
