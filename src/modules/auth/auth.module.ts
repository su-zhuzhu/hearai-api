import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [JwtModule, UserModule, HttpModule],
  controllers: [AuthController],
  providers: [PrismaService, AuthService],
  exports: [JwtModule],
})
export class AuthModule {}
