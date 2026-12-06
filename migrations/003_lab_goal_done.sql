-- เก็บเป้าหมาย lab ที่ทำสำเร็จแล้วรายข้อ (รีเฟรชหน้าแล้วไม่หาย) / persist per-goal lab progress
CREATE TABLE IF NOT EXISTS "LabGoalDone" (
  "userId" INTEGER NOT NULL,
  "labId"  TEXT NOT NULL,
  "goalId" TEXT NOT NULL,
  "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId", "labId", "goalId")
);
