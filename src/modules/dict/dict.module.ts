import { OssService } from '@/common/providers/oss.provider';
import { Module } from '@nestjs/common';
import { DictController } from './dict.controller';
import { DictService } from './dict.service';

@Module({
  imports: [],
  controllers: [DictController],
  providers: [OssService, DictService],
  exports: [],
})
export class DictModule {}
