import { CurrUser } from '@/common/decorators/current-user.decorator';
import type { AuthUser } from '@/common/interfaces/auth-user.interface';
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  MarkAllReadResultDto,
  NotificationListDto,
  NotificationWaitDto,
  QueryNotificationDto,
  UnreadNotificationCountDto,
  WaitNotificationDto,
} from './dto/notification.dto';
import { NotificationService } from './notification.service';

@Controller('api/notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /**
   * 获取我的通知列表
   */
  @Get()
  async getMyNotifications(
    @CurrUser() authUser: AuthUser,
    @Query() query: QueryNotificationDto,
  ): Promise<NotificationListDto> {
    return this.notificationService.getMyNotifications(
      BigInt(authUser.userId),
      query,
    );
  }

  /**
   * 长轮询等待新通知（最长挂起n秒，超时返回空列表，客户端立即重发）
   */
  @Get('wait')
  async waitForNotifications(
    @CurrUser() authUser: AuthUser,
    @Query() query: WaitNotificationDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<NotificationWaitDto> {
    // 客户端断开（关页面/切后台）时提前结束等待，避免空跑查库
    const abortController = new AbortController();
    res.on('close', () => abortController.abort());

    return this.notificationService.waitForNotifications(
      BigInt(authUser.userId),
      query.afterId,
      abortController.signal,
    );
  }

  /**
   * 获取我的未读通知数量
   */
  @Get('unread-count')
  async getUnreadCount(
    @CurrUser() authUser: AuthUser,
  ): Promise<UnreadNotificationCountDto> {
    return this.notificationService.getUnreadCount(BigInt(authUser.userId));
  }

  /**
   * 标记我的全部通知为已读
   */
  @Post('read-all')
  async markAllRead(
    @CurrUser() authUser: AuthUser,
  ): Promise<MarkAllReadResultDto> {
    return this.notificationService.markAllRead(BigInt(authUser.userId));
  }

  /**
   * 标记单条通知为已读
   */
  @Post(':id/read')
  async markRead(
    @CurrUser() authUser: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.notificationService.markRead(
      BigInt(authUser.userId),
      this.parseId(id),
    );
  }

  /**
   * 删除单条通知
   */
  @Delete(':id')
  async remove(
    @CurrUser() authUser: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.notificationService.remove(
      BigInt(authUser.userId),
      this.parseId(id),
    );
  }

  /**
   * 通知ID为 unsigned bigint，这里做合法性校验
   */
  private parseId(id: string): bigint {
    try {
      const value = BigInt(id);
      if (value <= BigInt(0)) {
        throw new Error('invalid id');
      }
      return value;
    } catch {
      throw new BadRequestException('通知ID无效');
    }
  }
}
