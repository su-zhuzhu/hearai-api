import { OssService } from '@/common/providers/oss.provider';
import { Injectable, Logger } from '@nestjs/common';
import { sample } from 'es-toolkit';

@Injectable()
export class SentencePronService {
  private readonly logger = new Logger(SentencePronService.name);

  constructor(private readonly ossService: OssService) {}

  /**
   * 获取发音URL
   * @param sentenceId
   * @param speakers
   * @returns
   */
  async getPronUrl(
    sentenceId: bigint,
    speakers: string[],
  ): Promise<string | null> {
    const speaker = sample(speakers);
    return this.ossService.generateSignatureUrl(
      `sentence_pronunciations/speakers/${speaker}/${sentenceId.toString()}.opus`,
    );
  }
}
