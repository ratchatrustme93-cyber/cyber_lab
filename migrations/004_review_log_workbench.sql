-- ประวัติการทบทวน flashcard + ความคืบหน้า Log Workbench / flashcard review history + workbench progress
CREATE TABLE IF NOT EXISTS "ReviewLog" (
  "id"       SERIAL PRIMARY KEY,
  "userId"   INTEGER NOT NULL,
  "termId"   INTEGER NOT NULL,
  "deck"     TEXT NOT NULL,
  "en"       TEXT NOT NULL,
  "correct"  BOOLEAN NOT NULL,
  "box"      INTEGER NOT NULL,
  "at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ReviewLog_userId_at_idx" ON "ReviewLog" ("userId", "at");

CREATE TABLE IF NOT EXISTS "WorkbenchDone" (
  "userId" INTEGER NOT NULL,
  "setId"  TEXT NOT NULL,
  "qid"    TEXT NOT NULL,
  "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId", "setId", "qid")
);
