import { Module } from '@nestjs/common';
import { LearningSentenceService } from './learning-sentence.service';
import { ReviewSentenceService } from './review-sentence.service';
import { SentenceController } from './sentence.controller';
import { SentenceService } from './sentence.service';
import { OssService } from '@/common/providers/oss.provider';
import { SentencePronService } from './sentence-pron.service';

@Module({
  imports: [],
  controllers: [SentenceController],
  providers: [
    OssService,
    SentenceService,
    ReviewSentenceService,
    LearningSentenceService,
    SentencePronService,
  ],
  exports: [SentenceService],
})
export class SentenceModule {}
