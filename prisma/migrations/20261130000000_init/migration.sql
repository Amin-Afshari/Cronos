-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthDate" DATE NOT NULL,
    "lifespanYears" INTEGER NOT NULL DEFAULT 80,
    "telegramId" BIGINT,
    "sessionToken" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "phone" TEXT,
    "recoveryCodeHash" TEXT,
    "recoveryCodeExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Discipline" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "frequency" TEXT NOT NULL DEFAULT 'DAILY',
    "weekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "timesPerWeek" INTEGER,
    "color" TEXT NOT NULL DEFAULT '#f59e0b',
    "scope" TEXT NOT NULL DEFAULT 'ALWAYS',
    "scopeStart" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Discipline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisciplineLog" (
    "id" TEXT NOT NULL,
    "disciplineId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DisciplineLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeriodMeta" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "PeriodMeta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Todo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Todo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TodoLog" (
    "id" TEXT NOT NULL,
    "todoId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TodoLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Note" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Profile_telegramId_key" ON "Profile"("telegramId");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_sessionToken_key" ON "Profile"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_phone_key" ON "Profile"("phone");

-- CreateIndex
CREATE INDEX "Discipline_userId_scope_scopeStart_idx" ON "Discipline"("userId", "scope", "scopeStart");

-- CreateIndex
CREATE INDEX "DisciplineLog_date_idx" ON "DisciplineLog"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DisciplineLog_disciplineId_date_key" ON "DisciplineLog"("disciplineId", "date");

-- CreateIndex
CREATE INDEX "PeriodMeta_userId_kind_idx" ON "PeriodMeta"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "PeriodMeta_userId_kind_startDate_key" ON "PeriodMeta"("userId", "kind", "startDate");

-- CreateIndex
CREATE INDEX "Todo_userId_kind_startDate_idx" ON "Todo"("userId", "kind", "startDate");

-- CreateIndex
CREATE INDEX "TodoLog_date_idx" ON "TodoLog"("date");

-- CreateIndex
CREATE UNIQUE INDEX "TodoLog_todoId_date_key" ON "TodoLog"("todoId", "date");

-- CreateIndex
CREATE INDEX "Note_userId_kind_startDate_idx" ON "Note"("userId", "kind", "startDate");

-- AddForeignKey
ALTER TABLE "Discipline" ADD CONSTRAINT "Discipline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplineLog" ADD CONSTRAINT "DisciplineLog_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "Discipline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeriodMeta" ADD CONSTRAINT "PeriodMeta_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Todo" ADD CONSTRAINT "Todo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TodoLog" ADD CONSTRAINT "TodoLog_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "Todo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
