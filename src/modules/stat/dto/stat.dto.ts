export interface StatInfoDto {
  // 语句库总数
  totalSentenceCount: number;
  // 语句库更新时间 (形如 20260202)
  sentenceUpdatedAt: number | null;
  // 累计学习语句总数
  userSentenceTotalCount: number;
}
