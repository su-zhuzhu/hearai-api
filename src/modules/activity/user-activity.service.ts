import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { TransactionAdapter } from '@/database/transactional';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';

@Injectable()
export class UserActivityService {
  private readonly logger = new Logger(UserActivityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
  ) {}

  @Transactional()
  async updateCollectedCount(userId: bigint, activityId: bigint) {
    // 已收集的活动语句数量分组
    const collectedActivitySentenceCounts =
      await this.txHost.tx.userSentenceHistory.groupBy({
        by: ['sentenceId'],
        where: {
          userId,
          sentence: {
            activityId,
          },
          isReviewed: false,
        },
      });
    const collectedCount = collectedActivitySentenceCounts.length;

    await this.txHost.tx.userActivity.upsert({
      where: {
        userId_activityId: {
          userId,
          activityId,
        },
      },
      create: {
        userId,
        activityId,
        collectedCount,
      },
      update: {
        collectedCount,
      },
    });
  }
}
