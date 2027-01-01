-- AlterTable
ALTER TABLE "Internship" ADD COLUMN "applicationNo" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Internship_applicationNo_key" ON "Internship"("applicationNo");

-- CreateTable
CREATE TABLE "ImportedCommissioner" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,

    CONSTRAINT "ImportedCommissioner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImportedCommissioner_departmentId_idx" ON "ImportedCommissioner"("departmentId");

-- AddForeignKey
ALTER TABLE "ImportedCommissioner" ADD CONSTRAINT "ImportedCommissioner_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ImportRun" (
    "id" SERIAL NOT NULL,
    "added" INTEGER NOT NULL,
    "updated" INTEGER NOT NULL,
    "review" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportRun_pkey" PRIMARY KEY ("id")
);
