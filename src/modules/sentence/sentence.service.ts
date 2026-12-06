import { getMap } from '@/common/tools/tool';
import { tokenizeWords } from '@/common/tools/word-tokenizer';
import { LearningPreference } from '@/generated/prisma/client';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UserSentenceHistoryDto } from './dto/sentence.dto';
import { LearningSentenceService } from './learning-sentence.service';
import { ReviewSentenceService } from './review-sentence.service';
import { SentencePronService } from './sentence-pron.service';

@Injectable()
export class SentenceService {
  private readonly logger = new Logger(SentenceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly learningSentenceService: LearningSentenceService,
    private readonly reviewSentenceService: ReviewSentenceService,
    private readonly sentencePronService: SentencePronService,
  ) {}

  /**
   * 获取初始语句
   * @param userId
   * @returns
   */
  async getSentences(userId: bigint): Promise<UserSentenceHistoryDto[]> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
    });

    // 按需 推动下一批次语句生成
    await this.getPlannedNext(
      userId,
      user.sentenceLevel,
      user.learningPreference,
    );

    const userSentenceHistories =
      await this.prisma.userSentenceHistory.findMany({
        where: {
          userId,
          isFinished: false,
        },
        include: {
          sentence: true,
        },
      });

    return this.formatDto(
      userSentenceHistories.map((v) => ({
        id: v.id,
        sentenceId: v.sentenceId,
        words: v.sentence.words,
        translation: v.sentence.translation,
        speakers: v.sentence.speakers?.split(',') ?? [],
        activityId: v.sentence.activityId,
      })),
    );
  }

  /**
   * 获取追加语句
   * @param userId
   * @returns
   */
  async getNextSentences(userId: bigint): Promise<UserSentenceHistoryDto[]> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
    });

    // 按需 推动下一批次语句生成
    const historyIds = await this.getPlannedNext(
      userId,
      user.sentenceLevel,
      user.learningPreference,
    );
    if (historyIds.length === 0) {
      return [];
    }

    const userSentenceHistories =
      await this.prisma.userSentenceHistory.findMany({
        where: {
          id: {
            in: historyIds,
          },
          userId,
          isFinished: false,
        },
        include: {
          sentence: true,
        },
      });

    return this.formatDto(
      userSentenceHistories.map((v) => ({
        id: v.id,
        sentenceId: v.sentenceId,
        words: v.sentence.words,
        translation: v.sentence.translation,
        speakers: v.sentence.speakers?.split(',') ?? [],
        activityId: v.sentence.activityId,
      })),
    );
  }

  /**
   * 整理DTO，加发音URL、加分词
   * @param data
   * @returns
   */
  private async formatDto(
    data: {
      id: bigint;
      sentenceId: bigint;
      words: string;
      translation: string;
      speakers: string[];
      activityId: bigint | null;
    }[],
  ): Promise<UserSentenceHistoryDto[]> {
    // 批量取发音URL
    const pronUrls: { sentenceId: bigint; pronUrl: string | null }[] = [];
    await Promise.all(
      data.map(async (v) => {
        pronUrls.push({
          sentenceId: v.sentenceId,
          pronUrl: await this.sentencePronService.getPronUrl(
            v.sentenceId,
            v.speakers,
          ),
        });
      }),
    );

    const activityIds = data.map((v) => v.activityId).filter((v) => v != null);
    const activities = await this.prisma.activity.findMany({
      where: {
        id: {
          in: activityIds,
        },
      },
    });
    const activitiesMap = getMap(activities, 'id');

    return data.map((v) => {
      const words = tokenizeWords(v.words);

      const pronUrl = pronUrls.find(
        (pronUrl) => pronUrl.sentenceId === v.sentenceId,
      )?.pronUrl;
      return {
        taskId: v.id.toString(),
        tokenizeWords: words,
        translation: v.translation,
        pronUrl: pronUrl || null,
        activityCover:
          v.activityId == null
            ? null
            : (activitiesMap.get(v.activityId)?.cover ?? null),
      };
    });
  }

  /**
   * 创建语句任务
   * @param userId
   * @param sentences
   * @returns 语句任务的ids
   */
  private async createUserSentenceHistories(
    userId: bigint,
    sentences: { sentenceId: bigint; isReviewed: boolean; speaker: string }[],
  ): Promise<bigint[]> {
    const ids: bigint[] = [];
    await this.prisma.$transaction(async (tx) => {
      for (let i = 1; i < sentences.length; i++) {
        const model = await tx.userSentenceHistory.create({
          data: {
            userId,
            sentenceId: sentences[i].sentenceId,
            speaker: sentences[i].speaker,
            isFinished: false,
            hintCount: 0,
            thinkingTime: 0,
            isReviewed: sentences[i].isReviewed,
          },
        });
        ids.push(model.id);
      }
    });
    return ids;
  }

  /**
   * 获取已经规划好的语句
   * @param userId
   * @param lesentenceLevelvel
   * @param planCount
   * @returns
   */
  private async getPlannedSentences(
    userId: bigint,
    sentenceLevel: number,
    planCount: number,
    userLearningPreference: LearningPreference,
  ): Promise<{ sentenceId: bigint; isReviewed: boolean; speaker: string }[]> {
    // 复习比例
    const reviewRatio = (
      {
        [LearningPreference.MORE_NEW]: 0.1,
        [LearningPreference.MORE_REVIEW]: 0.5,
        [LearningPreference.BALANCE]: 0.3,
      } satisfies Record<LearningPreference, number>
    )[userLearningPreference];
    const reviewCount = Math.floor(planCount * reviewRatio); // 先保证复习的数量，剩下的都是学习数量

    const r = await this.reviewSentenceService.pickReviewSentences(
      userId,
      reviewCount,
    );

    // 计划数量 - 实际复习量 = 学习数量
    const learningWordCount = planCount - r.length;

    const l = await this.learningSentenceService.pickLearningSentences(
      userId,
      sentenceLevel,
      learningWordCount,
    );

    // 先复习，再学习
    return [...r, ...l];
  }

  /**
   * 按需 推动下一批次语句生成
   * @param userId
   * @param sentenceLevel
   * @returns 生成后的新语句ids
   */
  private async getPlannedNext(
    userId: bigint,
    sentenceLevel: number,
    userLearningPreference: LearningPreference,
  ): Promise<bigint[]> {
    const PLAN_BATCH_COUNT = 10; // 每批次需要规划的语句数量

    const undoneCount = await this.prisma.userSentenceHistory.count({
      where: {
        userId,
        isFinished: false,
      },
    });
    // 预先生成下一批次的语句
    if (undoneCount < PLAN_BATCH_COUNT / 2) {
      // 获取已经规划好的语句
      const sentences = await this.getPlannedSentences(
        userId,
        sentenceLevel,
        PLAN_BATCH_COUNT,
        userLearningPreference,
      );
      // 写入数据库
      return this.createUserSentenceHistories(userId, sentences);
    }
    return [];
  }

  /**
   * 清理用户当前听力队列
   * @param userId
   */
  async cleanUserQueue(userId: bigint) {
    await this.prisma.userSentenceHistory.deleteMany({
      where: {
        userId,
        isFinished: false,
      },
    });
  }
}
