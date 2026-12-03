import { getToday } from '@/common/tools/tool';
import { ActivityWhereInput } from '@/generated/prisma/models';
import { Injectable, Logger } from '@nestjs/common';
import { parse } from 'date-fns';
import { PrismaService } from '../../database/prisma.service';
import { ActivityDto } from './dto/activity.dto';

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取所有限时活动
   * @param userId
   * @param all true=包含过期 false=仅含当期
   * @returns
   */
  async getActivities(
    userId: bigint,
    all: boolean = true,
  ): Promise<ActivityDto[]> {
    const today = getToday();

    const activities = await this.prisma.activity.findMany({
      where: all ? {} : this.getAvailableWhere(today),
      select: {
        id: true,
        name: true,
        desc: true,
        cover: true,
        startDate: true,
        endDate: true,
        _count: {
          select: {
            sentences: true,
          },
        },
      },
    });
    const userActivities = await this.prisma.userActivity.findMany({
      where: {
        userId,
        id: {
          in: activities.map(({ id }) => id),
        },
      },
    });

    return activities.map(({ _count, ...activity }) => {
      const userActivity = userActivities.find(({ id }) => id === activity.id);
      const startDate = activity.startDate
        ? parse(activity.startDate.toString(), 'yyyyMMdd', new Date())
        : null;
      const endDate = activity.endDate
        ? parse(activity.endDate.toString(), 'yyyyMMdd', new Date())
        : null;
      const isAvailable =
        today >= (activity.startDate ?? 0) &&
        today <= (activity.endDate ?? Infinity);
      return {
        name: activity.name,
        desc: activity.desc,
        cover: activity.cover,
        startDate,
        endDate,
        sentenceCount: _count.sentences,
        learntCount: userActivity?.collectedCount ?? 0,
        isAvailable,
      };
    });
  }

  private getAvailableWhere(today: number): ActivityWhereInput {
    return {
      AND: [
        { OR: [{ startDate: null }, { startDate: { lte: today } }] },
        { OR: [{ endDate: null }, { endDate: { gte: today } }] },
      ],
    };
  }
}
