import { Module } from '@nestjs/common';
import { LearningSentenceService } from './learning-sentence.service';
import { ReviewSentenceService } from './review-sentence.service';
import { SentenceController } from './sentence.controller';
import { SentenceService } from './sentence.service';
import { OssService } from '@/common/providers/oss.provider';
import { SentencePronService } from './sentence-pron.service';
import { SentenceReportService } from './sentence-report.service';
import { UserMetricModule } from '../user-metric/user-metric.module';
import { ActivityModule } from '../activity/activity.module';

@Module({
  imports: [UserMetricModule, ActivityModule],
  controllers: [SentenceController],
  providers: [
    OssService,
    SentenceService,
    ReviewSentenceService,
    LearningSentenceService,
    SentencePronService,
    SentenceReportService,
  ],
  exports: [SentenceService],
})
export class SentenceModule {}
