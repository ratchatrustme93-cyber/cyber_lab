-- เพิ่มตาราง LabResult (ผลการทำ lab) / add LabResult table
CREATE TABLE IF NOT EXISTS "LabResult" (
  "labId"       TEXT PRIMARY KEY,
  "hintsUsed"   INTEGER NOT NULL DEFAULT 0,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
