-- CreateEnum
CREATE TYPE "PortalStage" AS ENUM ('DRAFT', 'SUBMITTED', 'REVIEW', 'CHANGES', 'APPROVED', 'REPORT', 'RECEIVED', 'DECLINED');

-- CreateTable
CREATE TABLE "PortalAccount" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "codeHash" TEXT NOT NULL,
    "sessionHash" TEXT,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "PortalAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortalApplication" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "order" "InternshipOrderType" NOT NULL,
    "termId" INTEGER NOT NULL,
    "company" TEXT NOT NULL,
    "plan" JSONB NOT NULL,
    "stage" "PortalStage" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortalApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortalEvent" (
    "id" SERIAL NOT NULL,
    "applicationId" TEXT NOT NULL,
    "stage" "PortalStage" NOT NULL,
    "note" TEXT NOT NULL,
    "reviewerId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PortalEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortalFile" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PortalFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PortalAccount_email_key" ON "PortalAccount"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PortalAccount_number_key" ON "PortalAccount"("number");

-- CreateIndex
CREATE UNIQUE INDEX "PortalAccount_sessionHash_key" ON "PortalAccount"("sessionHash");

-- CreateIndex
CREATE INDEX "PortalAccount_departmentId_idx" ON "PortalAccount"("departmentId");

-- CreateIndex
CREATE INDEX "PortalApplication_stage_idx" ON "PortalApplication"("stage");

-- CreateIndex
CREATE UNIQUE INDEX "PortalApplication_ownerId_termId_order_key" ON "PortalApplication"("ownerId", "termId", "order");

-- CreateIndex
CREATE INDEX "PortalEvent_applicationId_idx" ON "PortalEvent"("applicationId");

-- CreateIndex
CREATE INDEX "PortalFile_applicationId_kind_idx" ON "PortalFile"("applicationId", "kind");

-- AddForeignKey
ALTER TABLE "PortalAccount" ADD CONSTRAINT "PortalAccount_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortalApplication" ADD CONSTRAINT "PortalApplication_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "PortalAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortalApplication" ADD CONSTRAINT "PortalApplication_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortalEvent" ADD CONSTRAINT "PortalEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "PortalApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortalFile" ADD CONSTRAINT "PortalFile_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "PortalApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

