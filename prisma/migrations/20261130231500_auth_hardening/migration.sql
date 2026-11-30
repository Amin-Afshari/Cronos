-- AlterTable
ALTER TABLE "Profile"
  ADD COLUMN "recoveryAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "recoveryRequestedAt" TIMESTAMP(3),
  ADD COLUMN "linkTokenHash" TEXT;
