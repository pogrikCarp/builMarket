CREATE TABLE "StoreLinksSettings" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "telegramUrl" TEXT,
    "maxUrl" TEXT,
    "twoGisUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoreLinksSettings_pkey" PRIMARY KEY ("id")
);
