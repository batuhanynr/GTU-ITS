-- CreateTable
CREATE TABLE "BelgeSayfa" (
    "id" SERIAL NOT NULL,
    "belgeId" INTEGER NOT NULL,
    "sayfa" INTEGER NOT NULL,
    "metin" TEXT NOT NULL,

    CONSTRAINT "BelgeSayfa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BelgeSayfa_belgeId_idx" ON "BelgeSayfa"("belgeId");

-- AddForeignKey
ALTER TABLE "BelgeSayfa" ADD CONSTRAINT "BelgeSayfa_belgeId_fkey" FOREIGN KEY ("belgeId") REFERENCES "StajBelge"("id") ON DELETE CASCADE ON UPDATE CASCADE;
