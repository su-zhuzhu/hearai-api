import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ClsModule } from 'nestjs-cls';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { PrismaModule } from './database/prisma.module';
import { PrismaService } from './database/prisma.service';
import { PrismaClient } from './generated/prisma/client';
import { ActivityModule } from './modules/activity/activity.module';
import { AuthModule } from './modules/auth/auth.module';
import { DictModule } from './modules/dict/dict.module';
import { NotificationModule } from './modules/notification/notification.module';
import { SentenceModule } from './modules/sentence/sentence.module';
import { StatModule } from './modules/stat/stat.module';
import { TrophyModule } from './modules/trophy/trophy.module';
import { UserMetricModule } from './modules/user-metric/user-metric.module';
import { UserModule } from './modules/user/user.module';
import { CacheModule } from '@nestjs/cache-manager';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    // 先加载环境变量，供各模块的 Provider 初始化时读取
    ConfigModule.forRoot({ isGlobal: true }),
    // 事件总线：跨模块解耦通信（监听器由各模块 Provider 上的 @OnEvent 自动注册）
    EventEmitterModule.forRoot(),
    AuthModule,
    UserModule,
    SentenceModule,
    DictModule,
    PrismaModule,
    TrophyModule,
    UserMetricModule,
    ActivityModule,
    NotificationModule,
    StatModule,
    CacheModule.register({ isGlobal: true }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'short',
          ttl: 1000,
          limit: 3,
        },
        {
          name: 'medium',
          ttl: 10000,
          limit: 20,
        },
        {
          name: 'long',
          ttl: 60000,
          limit: 100,
        },
      ],
    }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
      },
      plugins: [
        new ClsPluginTransactional({
          imports: [PrismaModule],
          adapter: new TransactionalAdapterPrisma<PrismaClient>({
            prismaInjectionToken: PrismaService,
            sqlFlavor: 'mariadb',
          }),
        }),
      ],
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
  ],
})
export class AppModule {}
