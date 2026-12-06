import { Prisma, PrismaClient } from '../../../prisma/client';

// one instance, created when this module is first imported
export const prisma = new PrismaClient();

// Lets helpers run either standalone or inside a prisma.$transaction(async (tx) => ...)
export type Db = typeof prisma | Prisma.TransactionClient;