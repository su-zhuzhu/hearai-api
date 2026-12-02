import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { PrismaClient } from '../generated/prisma/client';

export type TransactionAdapter = TransactionalAdapterPrisma<PrismaClient>;
