CREATE TABLE "NewsletterConsent" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "consentVersion" TEXT NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" TIMESTAMP(3),
  CONSTRAINT "NewsletterConsent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "NewsletterConsent_email_key" ON "NewsletterConsent"("email");

CREATE TABLE "SupportConversation" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportConversation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportConversation_tokenHash_key" ON "SupportConversation"("tokenHash");

CREATE TABLE "SupportMessage" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "sender" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "telegramMessageId" INTEGER,
  "telegramUpdateId" BIGINT,
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SupportMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "SupportConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SupportMessage_telegramMessageId_key" ON "SupportMessage"("telegramMessageId");
CREATE UNIQUE INDEX "SupportMessage_telegramUpdateId_key" ON "SupportMessage"("telegramUpdateId");
CREATE INDEX "SupportMessage_conversationId_createdAt_idx" ON "SupportMessage"("conversationId", "createdAt");

CREATE TABLE "CommunicationRateLimit" (
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunicationRateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "CommunicationRateLimit_expiresAt_idx" ON "CommunicationRateLimit"("expiresAt");
