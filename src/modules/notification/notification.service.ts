import { TransactionAdapter } from '@/database/transactional';
import { UserNotification } from '@/generated/prisma/client';
import { TransactionHost } from '@nestjs-cls/transactional';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateNotificationDto,
  MarkAllReadResultDto,
  NotificationDto,
  NotificationListDto,
  NotificationWaitDto,
  QueryNotificationDto,
  UnreadNotificationCountDto,
} from './dto/notification.dto';

const DEFAULT_PAGE_SIZE = 20;

/// 长轮询挂起时长
const WAIT_TIMEOUT_MS = 30_000;
/// 长轮询查库间隔
const WAIT_POLL_INTERVAL_MS = 10_000;
/// 单次长轮询最多返回的通知数量，超出的由客户端用新游标继续拉取
const WAIT_BATCH_SIZE = 20;
/// user_notifications.id 是 unsigned bigint
const MAX_UNSIGNED_BIGINT = (1n << 64n) - 1n;

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
  ) {}

  /**
   * 创建一条通知。
   * 使用 txHost.tx，调用方处于事务中时会自动加入该事务。
   */
  async create(dto: CreateNotificationDto): Promise<void> {
    await this.txHost.tx.userNotification.create({
      data: {
        userId: dto.userId,
        type: dto.type,
        subType: dto.subType,
        title: dto.title,
        content: dto.content ?? '',
      },
    });
  }

  /**
   * 批量创建通知
   */
  async createMany(dtos: CreateNotificationDto[]): Promise<void> {
    if (dtos.length === 0) {
      return;
    }
    await this.txHost.tx.userNotification.createMany({
      data: dtos.map((dto) => ({
        userId: dto.userId,
        type: dto.type,
        subType: dto.subType,
        title: dto.title,
        content: dto.content ?? '',
      })),
    });
  }

  /**
   * 获取我的通知列表（按时间倒序分页）
   */
  async getMyNotifications(
    userId: bigint,
    query: QueryNotificationDto,
  ): Promise<NotificationListDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = { userId, deletedAt: null };

    const [notifications, total, unreadCount] = await Promise.all([
      this.prisma.userNotification.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.userNotification.count({ where }),
      this.prisma.userNotification.count({
        where: { ...where, readAt: null },
      }),
    ]);

    return {
      list: notifications.map((notification) => this.toDto(notification)),
      total,
      unreadCount,
      page,
      pageSize,
      hasMore: page * pageSize < total,
    };
  }

  /**
   * 长轮询等待新通知。
   *
   * - 最长挂起 WAIT_TIMEOUT_MS，有新通知立即返回；
   * - 超时返回空列表，客户端用返回的 afterId 立即重发；
   * - afterId 不传时以当前最新通知为起点，避免把历史通知当成新通知。
   */
  async waitForNotifications(
    userId: bigint,
    afterId: string | undefined,
    signal?: AbortSignal,
  ): Promise<NotificationWaitDto> {
    let cursor =
      this.parseAfterId(afterId) ??
      (await this.getLatestNotificationId(userId));
    const deadline = Date.now() + WAIT_TIMEOUT_MS;

    while (!signal?.aborted) {
      const notifications = await this.prisma.userNotification.findMany({
        where: {
          userId,
          deletedAt: null,
          id: { gt: cursor },
        },
        orderBy: { id: 'asc' },
        take: WAIT_BATCH_SIZE,
      });

      if (notifications.length > 0) {
        cursor = notifications[notifications.length - 1].id;
        return {
          list: notifications.map((notification) => this.toDto(notification)),
          afterId: cursor.toString(),
        };
      }

      if (Date.now() + WAIT_POLL_INTERVAL_MS >= deadline) {
        break;
      }
      await this.sleep(WAIT_POLL_INTERVAL_MS, signal);
    }

    return { list: [], afterId: cursor.toString() };
  }

  /**
   * 获取我的未读通知数量
   */
  async getUnreadCount(userId: bigint): Promise<UnreadNotificationCountDto> {
    const unreadCount = await this.prisma.userNotification.count({
      where: { userId, readAt: null, deletedAt: null },
    });
    return { unreadCount };
  }

  /**
   * 标记单条通知为已读（幂等）
   */
  async markRead(userId: bigint, id: bigint): Promise<void> {
    const result = await this.prisma.userNotification.updateMany({
      where: { id, userId, readAt: null, deletedAt: null },
      data: { readAt: new Date() },
    });
    if (result.count > 0) {
      return;
    }

    // 已经读过视为成功，只有通知不存在或不属于当前用户时才报错
    const exists = await this.prisma.userNotification.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (exists == null) {
      throw new NotFoundException('通知不存在');
    }
  }

  /**
   * 标记我的全部通知为已读
   */
  async markAllRead(userId: bigint): Promise<MarkAllReadResultDto> {
    const result = await this.prisma.userNotification.updateMany({
      where: { userId, readAt: null, deletedAt: null },
      data: { readAt: new Date() },
    });
    return { updatedCount: result.count };
  }

  /**
   * 删除通知（软删除）
   */
  async remove(userId: bigint, id: bigint): Promise<void> {
    const result = await this.prisma.userNotification.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('通知不存在');
    }
  }

  /**
   * 解析长轮询游标，空值表示从当前最新通知开始等待
   */
  private parseAfterId(afterId: string | undefined): bigint | null {
    if (afterId == null || afterId.trim() === '') {
      return null;
    }
    try {
      const value = BigInt(afterId);
      if (value < 0n || value > MAX_UNSIGNED_BIGINT) {
        throw new Error('out of range');
      }
      return value;
    } catch {
      throw new BadRequestException('afterId 无效');
    }
  }

  private async getLatestNotificationId(userId: bigint): Promise<bigint> {
    const latest = await this.prisma.userNotification.findFirst({
      where: { userId, deletedAt: null },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    return latest?.id ?? 0n;
  }

  /**
   * 可被 AbortSignal 提前唤醒的 sleep
   */
  private sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      signal?.addEventListener('abort', done, { once: true });
      if (signal?.aborted) {
        done();
      }
    });
  }

  private toDto(notification: UserNotification): NotificationDto {
    return {
      // BigInt 无法被 JSON 序列化，统一转成字符串
      id: notification.id.toString(),
      type: notification.type,
      subType: notification.subType,
      title: notification.title,
      content: notification.content,
      isRead: notification.readAt != null,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    };
  }
}
