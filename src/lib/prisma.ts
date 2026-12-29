import { Prisma, PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "file:./kasa.db";
}

const globalForPrisma = globalThis as unknown as {
  kasaPrisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.kasaPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.kasaPrisma = prisma;
}

export type PrismaTx = Prisma.TransactionClient | PrismaClient;

export default prisma;
