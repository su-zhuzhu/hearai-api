import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { ConfigModule } from '@nestjs/config';
import { SentenceModule } from './modules/sentence/sentence.module';
import { DictModule } from './modules/dict/dict.module';
import { ClsModule } from 'nestjs-cls';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { PrismaModule } from './database/prisma.module';
import { PrismaClient } from './generated/prisma/client';
import { PrismaService } from './database/prisma.service';
import { UserMetricModule } from './modules/user-metric/user-metric.module';
import { TrophyModule } from './modules/trophy/trophy.module';
import { ActivityModule } from './modules/activity/activity.module';

@Module({
  imports: [
    // 事件总线：跨模块解耦通信（监听器由各模块 Provider 上的 @OnEvent 自动注册）
    EventEmitterModule.forRoot(),
    AuthModule,
    UserModule,
    SentenceModule,
    DictModule,
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    TrophyModule,
    UserMetricModule,
    ActivityModule,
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
