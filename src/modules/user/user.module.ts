import { Module } from '@nestjs/common';
import { SentenceModule } from '../sentence/sentence.module';
import { UserMetricModule } from '../user-metric/user-metric.module';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [UserMetricModule, SentenceModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
