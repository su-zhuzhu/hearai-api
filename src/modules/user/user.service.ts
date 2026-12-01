import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../database/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from '@/generated/prisma/client';
import { generateCuteNickname } from 'cute-nickname';
import { makeId } from '@/common/tools/tool';
import { AppEvents } from '@/common/events/app-events';
import type { SentenceLevelChangedEvent } from '@/common/events/app-events';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async findById(id: bigint) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!user) {
      throw new NotFoundException('用户不存在');
    }
    return user;
  }

  async findByWechatOpenId(wechatOpenid: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { wechatOpenid, deletedAt: null },
    });
  }

  async findByGoogleOpenId(googleOpenid: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { googleOpenid, deletedAt: null },
    });
  }

  /**
   * 创建用户
   * @param dto wechatOpenid 与 googleOpenid 必须二选一
   * @returns
   */
  async create(dto: {
    wechatOpenid: string | null;
    googleOpenid: string | null;
  }): Promise<User> {
    const { wechatOpenid, googleOpenid } = dto;

    if (wechatOpenid === null && googleOpenid === null) {
      throw new BadRequestException(
        'wechatOpenid or googleOpenid must be provided',
      );
    }

    const id = makeId(12);
    return this.prisma.user.create({
      data: {
        username: wechatOpenid !== null ? 'wechat_' + id : 'google_' + id,
        nickname: generateCuteNickname({ forcePrefix: true }),
        // 新用户默认难度
        sentenceLevel: 0,
        wechatOpenid,
        googleOpenid,
      },
    });
  }

  async update(id: bigint, dto: UpdateUserDto) {
    const before = await this.findById(id);

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.sentenceLevel != null
          ? { sentenceLevel: dto.sentenceLevel }
          : {}),
      },
    });

    // 难度真正变化时才广播，避免重复提交同一等级误清空队列
    if (user.sentenceLevel !== before.sentenceLevel) {
      await this.emitSentenceLevelChanged(
        id,
        before.sentenceLevel,
        user.sentenceLevel,
      );
    }

    return user;
  }

  /**
   * 广播用户难度变更事件，由监听方（SentenceService）联动清理待练队列。
   * 等待监听器执行完再返回，保证接口返回后队列状态已一致；
   * 监听失败只记录日志——难度本身已落库，不应因此让请求失败。
   */
  private async emitSentenceLevelChanged(
    userId: bigint,
    from: number,
    to: number,
  ): Promise<void> {
    const event: SentenceLevelChangedEvent = { userId, from, to };
    try {
      await this.eventEmitter.emitAsync(AppEvents.SentenceLevelChanged, event);
    } catch (err) {
      this.logger.error(
        `事件 [${AppEvents.SentenceLevelChanged}] 监听器执行失败: user=${userId} ${from} -> ${to}`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}
