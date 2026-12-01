-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_profileId_idx" ON "Session"("profileId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Carry every existing cookie over to the new session table so nobody is
-- signed out by the upgrade. The old column held a single token per profile.
INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
SELECT md5(p.id || p."sessionToken" || NOW()::text),
       p.id,
       p."sessionToken",
       NULL,
       p."createdAt",
       NOW()
  FROM "Profile" p
 WHERE p."sessionToken" IS NOT NULL;

-- The single-token column is replaced by the Session table.
ALTER TABLE "Profile" DROP COLUMN "sessionToken";
