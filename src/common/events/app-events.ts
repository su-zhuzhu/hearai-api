/**
 * 全局事件总线契约
 *
 * 生产方与消费方只依赖本文件，模块之间无需互相 import，
 * 例如 UserModule 更新难度后发出事件，由 SentenceModule 监听并清理队列。
 */
export const AppEvents = {
  /** 用户语句难度发生变更 */
  SentenceLevelChanged: 'user.sentence_level.changed',
} as const;

export type AppEventName = (typeof AppEvents)[keyof typeof AppEvents];

export interface SentenceLevelChangedEvent {
  userId: bigint;
  /** 变更前难度 */
  from: number;
  /** 变更后难度 */
  to: number;
}
