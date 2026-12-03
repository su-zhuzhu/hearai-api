import { Controller, Get } from '@nestjs/common';
import { CurrUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ActivityService } from './activity.service';
import { ActivityDto } from './dto/activity.dto';

@Controller('api/activities')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get('available')
  async getAvailableActivities(
    @CurrUser() authUser: AuthUser,
  ): Promise<ActivityDto[]> {
    return this.activityService.getActivities(BigInt(authUser.userId), false);
  }

  @Get()
  async getActivities(@CurrUser() authUser: AuthUser): Promise<ActivityDto[]> {
    return this.activityService.getActivities(BigInt(authUser.userId));
  }
}
