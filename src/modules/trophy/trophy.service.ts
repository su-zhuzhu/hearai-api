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
    metric: { loginDays: number; newSentenceCount: number },
  ) {
    const activeTrophies = await this.txHost.tx.trophy.findMany({
      where: {
        status: TrophyStatus.ACTIVE,
      },
    });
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
  async getMyTrophyCount(userId: bigint) {
    const trophiesData: {
      trophyType: TrophyType;
      count: number;
    }[] = [
      {
        trophyType: TrophyType.GOLD,
        count: 0,
      },
      {
        trophyType: TrophyType.SILVER,
        count: 0,
      },
      {
        trophyType: TrophyType.BRONZE,
        count: 0,
      },
    ];
    const userTrophyGroupData = await this.prisma.userTrophy.groupBy({
      by: ['trophyType'],
      where: {
        userId,
      },
      _count: {
        id: true,
      },
    });
    const userTrophyGroupMap = new Map(
      userTrophyGroupData.map((v) => [v.trophyType, v]),
    );
    for (const trophyData of trophiesData) {
      const trophyCountData = userTrophyGroupMap.get(trophyData.trophyType);
      trophyData.count = trophyCountData?._count.id ?? 0;
    }
  }

  /**
   * 获取我的所有奖杯
   * @param userId
   * @returns
   */
  async getMyTrophies(userId: bigint) {
    const metric = await this.prisma.userMetric.findFirst({
      where: { userId },
    });
    if (metric == null) {
      return [];
    }

    const res: {
      trophyType: TrophyType;
      name: string;
      desc: string;
      progress: number;
      threshold: number;
      isHidden: boolean;
      isFinished: boolean;
      finishedAt: Date | null;
    }[] = [];
    const activeTrophies = await this.prisma.trophy.findMany({
      where: {
        status: TrophyStatus.ACTIVE,
      },
    });
    const userTrophies = await this.prisma.userTrophy.findMany({
      where: {
        userId,
      },
    });
    const userTrophyMap = new Map(
      userTrophies.map((v) => [v.trophyId.toString(), v]),
    );
    for (const trophy of activeTrophies) {
      const userTrophy = userTrophyMap.get(trophy.id.toString());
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
        name: trophy.name,
        desc: trophy.desc,
        progress,
        threshold: trophy.threshold,
        isHidden: trophy.isHidden,
        isFinished: false,
        finishedAt: null,
      });
    }
    return res;
  }
}
