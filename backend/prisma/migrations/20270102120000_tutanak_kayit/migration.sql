-- CreateTable
CREATE TABLE "MinutesRecord" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "termId" INTEGER NOT NULL,
    "meetingDate" TIMESTAMP(3) NOT NULL,
    "chair" TEXT,
    "members" TEXT[],
    "internshipIds" INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MinutesRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MinutesRecord_departmentId_termId_idx" ON "MinutesRecord"("departmentId", "termId");
