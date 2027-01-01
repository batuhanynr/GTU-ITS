-- CreateEnum
CREATE TYPE "StajAsama" AS ENUM ('DEFTER_BEKLENIYOR', 'INCELEMEDE', 'DUZELTME', 'ITIRAZ', 'TUTANAGA_HAZIR');

-- AlterTable
ALTER TABLE "Internship" ADD COLUMN "asama" "StajAsama",
ADD COLUMN "gerekce" TEXT,
ADD COLUMN "ozelNot" TEXT,
ADD COLUMN "fizikselTeslim" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "StajBelge" (
    "id" SERIAL NOT NULL,
    "internshipId" INTEGER NOT NULL,
    "tur" TEXT NOT NULL,
    "surum" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StajBelge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StajBelge_internshipId_idx" ON "StajBelge"("internshipId");

-- CreateTable
CREATE TABLE "StajItiraz" (
    "id" SERIAL NOT NULL,
    "internshipId" INTEGER NOT NULL,
    "gerekce" TEXT NOT NULL,
    "yanit" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StajItiraz_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StajItiraz_internshipId_idx" ON "StajItiraz"("internshipId");

-- CreateTable
CREATE TABLE "StajOlay" (
    "id" SERIAL NOT NULL,
    "internshipId" INTEGER NOT NULL,
    "tur" TEXT NOT NULL,
    "not" TEXT,
    "gerekce" TEXT,
    "yanit" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StajOlay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StajOlay_internshipId_idx" ON "StajOlay"("internshipId");

-- AddForeignKey
ALTER TABLE "StajBelge" ADD CONSTRAINT "StajBelge_internshipId_fkey" FOREIGN KEY ("internshipId") REFERENCES "Internship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StajItiraz" ADD CONSTRAINT "StajItiraz_internshipId_fkey" FOREIGN KEY ("internshipId") REFERENCES "Internship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StajOlay" ADD CONSTRAINT "StajOlay_internshipId_fkey" FOREIGN KEY ("internshipId") REFERENCES "Internship"("id") ON DELETE CASCADE ON UPDATE CASCADE;
