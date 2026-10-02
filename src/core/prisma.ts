import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../prisma/client/client";

declare global {
  var prisma: PrismaClient;
}

export const prisma = global.prisma ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

if (process.env.NODE_ENV === "development") {
  global.prisma = prisma;
}