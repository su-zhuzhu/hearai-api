import { TransactionAdapter } from '@/database/transactional';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { TrophyService } from '../trophy/trophy.service';
import { format } from 'date-fns';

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
    const today = Number(format(new Date(), 'yyyyMMdd'));

    const metric = await this.txHost.tx.userMetric.update({
      where: { userId, lastLoginDate: { not: today } },
      data: {
        loginDays: {
          increment: 1,
        },
        lastLoginDate: today,
      },
    });

    await this.trophyService.checkGrant(userId, {
      loginDays: metric.loginDays,
      newSentenceCount: metric.newSentenceCount,
    });
  }
}
