CREATE TABLE "SupportTelegramSettings" (
  "id" TEXT NOT NULL DEFAULT 'main',
  "encryptedCredentials" TEXT NOT NULL,
  "chatId" TEXT NOT NULL,
  "useTopics" BOOLEAN NOT NULL DEFAULT true,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "botUsername" TEXT,
  "verifiedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportTelegramSettings_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SupportTelegramTopic" (
  "conversationId" TEXT NOT NULL,
  "telegramScope" TEXT NOT NULL,
  "threadId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportTelegramTopic_pkey" PRIMARY KEY ("conversationId", "telegramScope"),
  CONSTRAINT "SupportTelegramTopic_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "SupportConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SupportTelegramTopic_telegramScope_threadId_key" ON "SupportTelegramTopic"("telegramScope", "threadId");
