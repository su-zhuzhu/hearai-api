import { TransactionAdapter } from '@/database/transactional';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UserActivityService } from '../activity/user-activity.service';
import { UserMetricService } from '../user-metric/user-metric.service';
import { ReportSentenceHistoryDto } from './dto/report-sentence-history.dto';

@Injectable()
export class SentenceReportService {
  private readonly logger = new Logger(SentenceReportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
    private readonly userMetricService: UserMetricService,
    private readonly userActivityService: UserActivityService,
  ) {}

  /**
   * 汇报语句情况
   * @param id
   * @param dto
   * @param userId
   * @returns
   */
  @Transactional()
  async report(dto: ReportSentenceHistoryDto, userId: bigint): Promise<void> {
    // 汇报语句学习情况 (更新用户语句历史)
    const userSentenceHistory = await this.txHost.tx.userSentenceHistory.update(
      {
        where: {
          id: BigInt(dto.taskId),
          userId,
          isFinished: false,
        },
        data: {
          isFinished: true,
          hintCount: dto.hintCount,
          thinkingTime: dto.thinkingTime,
        },
        include: {
          sentence: true,
        },
      },
    );

    // 更新 UserMetric (新语句)
    if (!userSentenceHistory.isReviewed) {
      await this.userMetricService.onNewSentenceCount(userId);
    }

    // 更新 UserActivity (语句是活动语句，且是第一次学习)
    if (
      userSentenceHistory.sentence.activityId != null &&
      !userSentenceHistory.isReviewed
    ) {
      await this.userActivityService.updateCollectedCount(
        userId,
        userSentenceHistory.sentence.activityId,
      );
    }
  }
}
