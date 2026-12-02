import { getToday } from '@/common/tools/tool';
import { Injectable, Logger } from '@nestjs/common';
import { parse } from 'date-fns';
import { PrismaService } from '../../database/prisma.service';
import { ActivityDto } from './dto/activity.dto';

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取当前所有限时活动
   * @param userId
   * @returns
   */
  async getAvailableActivities(userId: bigint): Promise<ActivityDto[]> {
    const today = getToday();

    const activities = await this.prisma.activity.findMany({
      where: {
        AND: [
          { OR: [{ startDate: null }, { startDate: { lte: today } }] },
          { OR: [{ endDate: null }, { endDate: { gte: today } }] },
        ],
      },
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
        sentences: {
          where: {
            userSentenceHistories: {
              some: { userId },
            },
          },
          select: {
            id: true,
          },
        },
      },
    });

    return activities.map(({ sentences, _count, ...activity }) => ({
      ...activity,
      startDate: activity.startDate
        ? parse(activity.startDate.toString(), 'yyyyMMdd', new Date())
        : null,
      endDate: activity.endDate
        ? parse(activity.endDate.toString(), 'yyyyMMdd', new Date())
        : null,
      sentenceCount: _count.sentences,
      learntCount: sentences.length,
    }));
  }
}
