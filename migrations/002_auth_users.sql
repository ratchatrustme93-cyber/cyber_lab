-- ระบบ login: ตาราง User/AuthSession + ผูกความคืบหน้ากับผู้ใช้ (userId)
-- ข้อมูลเดิมได้ userId = 0 แล้วผู้ใช้คนแรกที่สมัครจะรับไปเป็นของตัวเอง (ทำในโค้ด register)
BEGIN;
CREATE TABLE IF NOT EXISTS "User" (
  "id" SERIAL PRIMARY KEY,
  "username" TEXT NOT NULL UNIQUE,
  "displayName" TEXT NOT NULL,
  "passHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS "AuthSession" (
  "id" TEXT PRIMARY KEY,                       -- sha256 ของ token (ไม่เก็บ token จริง)
  "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "AuthSession_userId_idx" ON "AuthSession"("userId");

ALTER TABLE "LessonProgress" ADD COLUMN IF NOT EXISTS "userId" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LessonProgress" DROP CONSTRAINT IF EXISTS "LessonProgress_pkey";
ALTER TABLE "LessonProgress" ADD PRIMARY KEY ("userId", "lessonId");

ALTER TABLE "Note" ADD COLUMN IF NOT EXISTS "userId" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Note" DROP CONSTRAINT IF EXISTS "Note_pkey";
ALTER TABLE "Note" ADD PRIMARY KEY ("userId", "lessonId");

ALTER TABLE "LabResult" ADD COLUMN IF NOT EXISTS "userId" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LabResult" DROP CONSTRAINT IF EXISTS "LabResult_pkey";
ALTER TABLE "LabResult" ADD PRIMARY KEY ("userId", "labId");

ALTER TABLE "GlossaryTerm" ADD COLUMN IF NOT EXISTS "userId" INTEGER NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS "GlossaryTerm_lessonId_en_key";
CREATE UNIQUE INDEX IF NOT EXISTS "GlossaryTerm_userId_lessonId_en_key" ON "GlossaryTerm"("userId", "lessonId", "en");
CREATE INDEX IF NOT EXISTS "GlossaryTerm_userId_dueAt_idx" ON "GlossaryTerm"("userId", "dueAt");
COMMIT;
