import { TransactionAdapter } from '@/database/transactional';
import {
  NotificationType,
  TrophyEventType,
  TrophyStatus,
  TrophyType,
} from '@/generated/prisma/client';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { TrophyCount, TrophyDto } from './dto/trophy.dto';
import { getMap } from '@/common/tools/tool';

@Injectable()
export class TrophyService {
  private readonly logger = new Logger(TrophyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
  ) {}

  /**
   * 检查是否需要颁发奖杯
   * @param userId
   * @param metric
   * @returns
   */
  @Transactional()
  async checkGrant(
    userId: bigint,
    metric: {
      loginDays: number;
      newSentenceCount: number;
      loginStreakDays: number;
    },
  ) {
    const activeTrophies = await this.txHost.tx.trophy.findMany({
      where: {
        status: TrophyStatus.ACTIVE,
      },
    });
    if (activeTrophies.length === 0) {
      return;
    }
    const userTrophies = await this.txHost.tx.userTrophy.findMany({
      where: {
        userId,
      },
      select: {
        trophyId: true,
      },
    });
    const ownedTrophyIds = new Set(
      userTrophies.map((v) => v.trophyId.toString()),
    );

    const data: { userId: bigint; trophyId: bigint; trophyType: TrophyType }[] =
      [];
    const notificationData: {
      userId: bigint;
      type: NotificationType;
      subType: string;
      title: string;
      content: string;
      readAt: Date | null;
    }[] = [];

    for (const trophy of activeTrophies) {
      // 过滤掉已经获得的奖杯
      if (ownedTrophyIds.has(trophy.id.toString())) {
        continue;
      }

      if (trophy.event === TrophyEventType.LOGIN_DAYS) {
        if (metric.loginDays >= trophy.threshold) {
          data.push({
            userId,
            trophyId: trophy.id,
            trophyType: trophy.trophyType,
          });
          notificationData.push({
            userId,
            type: NotificationType.TROPHY_UNLOCKED,
            subType: trophy.trophyType,
            title: `恭喜！你解锁了一个新的奖杯 ${trophy.name}`,
            content: '',
            readAt: null,
          });
        }
      }
      if (trophy.event === TrophyEventType.NEW_SENTENCE_COUNT) {
        if (metric.newSentenceCount >= trophy.threshold) {
          data.push({
            userId,
            trophyId: trophy.id,
            trophyType: trophy.trophyType,
          });
          notificationData.push({
            userId,
            type: NotificationType.TROPHY_UNLOCKED,
            subType: trophy.trophyType,
            title: `恭喜！你解锁了一个新的奖杯 ${trophy.name}`,
            content: '',
            readAt: null,
          });
        }
      }
      if (trophy.event === TrophyEventType.LOGIN_STREAK_DAYS) {
        if (metric.loginStreakDays >= trophy.threshold) {
          data.push({
            userId,
            trophyId: trophy.id,
            trophyType: trophy.trophyType,
          });
          notificationData.push({
            userId,
            type: NotificationType.TROPHY_UNLOCKED,
            subType: trophy.trophyType,
            title: `恭喜！你解锁了一个新的奖杯 ${trophy.name}`,
            content: '',
            readAt: null,
          });
        }
      }
    }
    if (data.length === 0) {
      return;
    }
    await this.txHost.tx.userTrophy.createMany({ data });
    await this.txHost.tx.userNotification.createMany({
      data: notificationData,
    });
  }

  /**
   * 获取我的奖杯数量
   * @param userId
   */
  async getMyTrophyCount(userId: bigint): Promise<TrophyCount> {
    const data = {
      [TrophyType.PLATINUM]: 0,
      [TrophyType.GOLD]: 0,
      [TrophyType.SILVER]: 0,
      [TrophyType.BRONZE]: 0,
    };
    const userTrophyGroupData = await this.prisma.userTrophy.groupBy({
      by: ['trophyType'],
      where: {
        userId,
      },
      _count: {
        id: true,
      },
    });
    for (const trophyData of userTrophyGroupData) {
      data[trophyData.trophyType] = trophyData._count.id;
    }
    return data;
  }

  /**
   * 获取我的所有奖杯
   * @param userId
   * @returns
   */
  async getMyTrophies(userId: bigint): Promise<TrophyDto[]> {
    const metric = await this.prisma.userMetric.findFirst({
      where: { userId },
    });
    if (metric == null) {
      return [];
    }

    const res: TrophyDto[] = [];

    // 获取奖杯列表
    const activeTrophies = await this.prisma.trophy.findMany({
      where: {
        status: TrophyStatus.ACTIVE,
      },
    });
    // 获取我的奖杯
    const userTrophies = await this.prisma.userTrophy.findMany({
      where: {
        userId,
      },
    });
    const userTrophyMap = new Map(
      userTrophies.map((v) => [v.trophyId.toString(), v]),
    );

    // 用户总数
    const totalUserCount = await this.prisma.user.count();
    // 每个奖杯对应已经获得的用户数
    const trophyUserCounts = await this.prisma.userTrophy.groupBy({
      _count: {
        userId: true,
      },
      by: ['trophyId'],
    });
    const trophyUserCountsMap = getMap(trophyUserCounts, 'trophyId');

    for (const trophy of activeTrophies) {
      const userTrophy = userTrophyMap.get(trophy.id.toString());

      // 奖杯拥有率 (全体用户)
      const trophyUserCount =
        trophyUserCountsMap.get(trophy.id)?._count.userId ?? 0;
      const completionRate = Math.floor(
        (trophyUserCount / totalUserCount) * 10000,
      );

      /**
       * 已获得奖杯
       */
      if (userTrophy) {
        res.push({
          trophyType: trophy.trophyType,
          name: trophy.name,
          desc: trophy.desc,
          progress: trophy.threshold,
          threshold: trophy.threshold,
          // 已获得的奖杯不会是隐藏奖杯了
          isHidden: false,
          isFinished: true,
          finishedAt: userTrophy.createdAt,
          sort: trophy.sort,
          completionRate,
        });
        continue;
      }
      /**
       * 未获得奖杯
       */
      let progress = 0;
      if (trophy.event === TrophyEventType.LOGIN_DAYS) {
        progress = metric.loginDays;
      }
      if (trophy.event === TrophyEventType.NEW_SENTENCE_COUNT) {
        progress = metric.newSentenceCount;
      }
      res.push({
        trophyType: trophy.trophyType,
        name: trophy.isHidden ? '-' : trophy.name,
        desc: trophy.isHidden ? '-' : trophy.desc,
        progress: progress,
        threshold: trophy.threshold,
        isHidden: trophy.isHidden,
        isFinished: false,
        finishedAt: null,
        sort: trophy.sort,
        completionRate,
      });
    }
    return res;
  }
}
