import { makeId } from '@/common/tools/tool';
import { TransactionAdapter } from '@/database/transactional';
import { LearningPreference, User } from '@/generated/prisma/client';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { generateCuteNickname } from 'cute-nickname';
import { PrismaService } from '../../database/prisma.service';
import { SentenceService } from '../sentence/sentence.service';
import { UserMetricService } from '../user-metric/user-metric.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly txHost: TransactionHost<TransactionAdapter>,
    private readonly userMetricService: UserMetricService,
    private readonly sentenceService: SentenceService,
  ) {}

  @Transactional()
  async onUserLogin(id: bigint, deviceInfo: string): Promise<void> {
    // 创建登录记录
    await this.txHost.tx.userLoginHistory.create({
      data: {
        userId: id,
        deviceInfo: deviceInfo.slice(0, 1000),
      },
    });

    // 更新指标
    await this.userMetricService.onLoginDays(id);
  }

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
  @Transactional()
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
    const user = await this.txHost.tx.user.create({
      data: {
        username: wechatOpenid !== null ? 'wechat_' + id : 'google_' + id,
        nickname: generateCuteNickname({ forcePrefix: true }),
        // 新用户默认难度
        sentenceLevel: 0,
        learningPreference: LearningPreference.BALANCE,
        wechatOpenid,
        googleOpenid,
      },
    });
    await this.userMetricService.initMetric(user.id);

    return user;
  }

  async update(id: bigint, dto: UpdateUserDto) {
    const before = await this.findById(id);

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.sentenceLevel != null
          ? { sentenceLevel: dto.sentenceLevel }
          : {}),
        ...(dto.learningPreference != null
          ? { learningPreference: dto.learningPreference }
          : {}),
      },
    });

    // 难度真正变化时才广播，避免重复提交同一等级误清空队列
    if (user.sentenceLevel !== before.sentenceLevel) {
      await this.sentenceService.cleanUserQueue(id);
    }

    return user;
  }
}
