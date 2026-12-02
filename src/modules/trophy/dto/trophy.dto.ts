import { TrophyType } from '@/generated/prisma/client';

export type TrophyCount = Record<TrophyType, number>;

export interface TrophyDto {
  trophyType: TrophyType;
  name: string;
  desc: string;
  // 进度，当前值
  progress: number;
  // 目标值
  threshold: number;
  // 是否是隐藏奖杯，隐藏奖杯不允许显示name、desc、progress、threshold
  isHidden: boolean;
  isFinished: boolean;
  finishedAt: Date | null;
}
