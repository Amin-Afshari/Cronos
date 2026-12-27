import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrisma>;
};

/** Neon and other poolers close idle sockets; retry when a connection drops. */
function isClosedConnection(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== "object" || depth > 4) return false;
  const code = "code" in error ? String(error.code) : "";
  const message = "message" in error ? String(error.message) : "";
  const name = "name" in error ? String(error.name) : "";
  if (
    code === "P1017" ||
    name.includes("ConnectionClosed") ||
    message.includes("Server has closed the connection") ||
    message.includes("ConnectionClosed")
  ) {
    return true;
  }
  if ("cause" in error && isClosedConnection(error.cause, depth + 1)) return true;
  if (
    "driverAdapterError" in error &&
    isClosedConnection(error.driverAdapterError, depth + 1)
  ) {
    return true;
  }
  return false;
}

function createPrisma() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 20_000,
    keepAlive: true,
    maxUses: 50,
  });
  pool.on("error", () => {
    // Idle sockets can drop; the next query opens a fresh connection.
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter }).$extends({
    query: {
      async $allOperations({ args, query }) {
        let lastError: unknown;
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            return await query(args);
          } catch (error) {
            lastError = error;
            if (!isClosedConnection(error) || attempt === 3) throw error;
            await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
          }
        }
        throw lastError;
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
