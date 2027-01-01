-- CreateTable
CREATE TABLE "FormKatalog" (
    "kod" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "baglanti" TEXT NOT NULL,
    "surum" TEXT NOT NULL,
    "zorunlu" BOOLEAN NOT NULL,
    "teslim" TEXT NOT NULL,
    "dolduran" TEXT NOT NULL,
    "yonerge" TEXT NOT NULL,
    "bolumId" INTEGER NOT NULL,
    "stajTuru" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormKatalog_pkey" PRIMARY KEY ("kod")
);
