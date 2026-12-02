-- AlterTable
ALTER TABLE "Session" ADD COLUMN "clientKey" TEXT;

-- A Mini App should have one session per Telegram account, not one per open.
CREATE UNIQUE INDEX "Session_profileId_clientKey_key" ON "Session"("profileId", "clientKey");
