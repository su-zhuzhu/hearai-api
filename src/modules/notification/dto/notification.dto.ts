import { NotificationType } from '@/generated/prisma/client';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * 创建通知（供其他模块内部调用）
 */
export interface CreateNotificationDto {
  userId: bigint;
  type: NotificationType;
  subType: string;
  title: string;
  content?: string;
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  subType: string;
  title: string;
  content: string;
  /// 是否已读
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export class QueryNotificationDto {
  /// 页码，从 1 开始
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  /// 每页数量
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export interface NotificationListDto {
  list: NotificationDto[];
  total: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export class WaitNotificationDto {
  /// 只返回 id 大于该值的通知；不传则从当前最新通知之后开始等待
  @IsOptional()
  @IsString()
  afterId?: string;
}

export interface NotificationWaitDto {
  /// 新通知（按 id 升序），空数组表示等待超时
  list: NotificationDto[];
  /// 下次请求携带的游标
  afterId: string;
}

export interface UnreadNotificationCountDto {
  unreadCount: number;
}

export interface MarkAllReadResultDto {
  /// 本次标记为已读的通知数量
  updatedCount: number;
}
