import { TransactionAdapter } from '@/database/transactional';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import { format, subDays } from 'date-fns';
import { PrismaService } from '../../database/prisma.service';
import { TrophyService } from '../trophy/trophy.service';

@Injectable()
export class UserMetricService {
  private readonly logger = new Logger(UserMetricService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
    private readonly trophyService: TrophyService,
  ) {}

  async initMetric(userId: bigint) {
    await this.txHost.tx.userMetric.create({
      data: {
        userId,
        loginDays: 0,
        newSentenceCount: 0,
        lastLoginDate: 0,
      },
    });
  }

  @Transactional()
  async onLoginDays(userId: bigint): Promise<void> {
    const now = new Date();
    const today = Number(format(now, 'yyyyMMdd'));
    const yesterday = Number(format(subDays(now, 1), 'yyyyMMdd'));

    // 更新持续登录天数（一定在 更新登录天数 之前）
    await this.txHost.tx.userMetric.updateMany({
      where: { userId, lastLoginDate: yesterday },
      data: {
        loginStreakDays: {
          increment: 1,
        },
      },
    });
    // 更新登录天数
    await this.txHost.tx.userMetric.updateMany({
      where: { userId, lastLoginDate: { not: today } },
      data: {
        loginDays: {
          increment: 1,
        },
        lastLoginDate: today,
      },
    });

    const metric = await this.txHost.tx.userMetric.findUniqueOrThrow({
      where: { userId },
    });

    await this.trophyService.checkGrant(userId, {
      loginDays: metric.loginDays,
      newSentenceCount: metric.newSentenceCount,
      loginStreakDays: metric.loginStreakDays,
    });
  }

  @Transactional()
  async onNewSentenceCount(userId: bigint): Promise<void> {
    const metric = await this.txHost.tx.userMetric.update({
      where: { userId },
      data: {
        newSentenceCount: {
          increment: 1,
        },
      },
    });

    await this.trophyService.checkGrant(userId, {
      loginDays: metric.loginDays,
      newSentenceCount: metric.newSentenceCount,
      loginStreakDays: metric.loginStreakDays,
    });
  }
}
