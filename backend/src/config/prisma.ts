import { PrismaClient } from '@prisma/client';

// Single shared Prisma client (generated from prisma/schema.prisma).
const prisma = new PrismaClient();
export default prisma;
