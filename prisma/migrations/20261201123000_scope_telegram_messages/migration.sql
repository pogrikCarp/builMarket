ALTER TABLE "SupportMessage" ADD COLUMN "telegramScope" TEXT;
DROP INDEX "SupportMessage_telegramMessageId_key";
DROP INDEX "SupportMessage_telegramUpdateId_key";
CREATE UNIQUE INDEX "SupportMessage_telegramScope_telegramMessageId_key" ON "SupportMessage"("telegramScope", "telegramMessageId");
CREATE UNIQUE INDEX "SupportMessage_telegramScope_telegramUpdateId_key" ON "SupportMessage"("telegramScope", "telegramUpdateId");
