import { Injectable, Logger } from '@nestjs/common';
import { format } from 'date-fns';
import { PrismaService } from '../../database/prisma.service';
import { StatInfoDto } from './dto/stat.dto';

@Injectable()
export class StatService {
  private readonly logger = new Logger(StatService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getStatInfo(): Promise<StatInfoDto> {
    const totalSentenceCount = await this.prisma.sentence.count();
    const latestSentence = await this.prisma.sentence.findFirst({
      take: 1,
      orderBy: {
        createdAt: 'desc',
      },
    });
    const userSentenceTotalCount =
      await this.prisma.userSentenceHistory.count();
    return {
      totalSentenceCount,
      sentenceUpdatedAt: latestSentence
        ? Number(format(latestSentence.createdAt, 'yyyyMMdd'))
        : null,
      userSentenceTotalCount,
    };
  }
}
