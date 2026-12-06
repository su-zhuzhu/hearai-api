import { LearningPreference } from '@/generated/prisma/client';

export interface UserDto {
  nickname: string;
  sentenceLevel: number;
  learningPreference: LearningPreference;
  createdAt: Date;
}
