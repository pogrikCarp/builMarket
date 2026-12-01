-- Optional campaign deadlines; no changes to products, stock, orders or payments.
ALTER TABLE "HeaderCampaign" ADD COLUMN "endsAt" TIMESTAMP(3);
ALTER TABLE "HeaderCampaign" ADD COLUMN "saleEndsAt" TIMESTAMP(3);
ALTER TABLE "PromoItem" ADD COLUMN "endsAt" TIMESTAMP(3);

-- Change only the known obsolete 11.11 theme. Preserve custom/disabled themes.
INSERT INTO "HeaderCampaign" ("id", "theme", "customTitle", "buttonLabel", "updatedAt")
VALUES ('main', 'new-year', 'Сезонные акции', '', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE SET "theme" = 'new-year', "buttonLabel" = '', "updatedAt" = CURRENT_TIMESTAMP
WHERE "HeaderCampaign"."theme" = 'sale-1111';

-- Keep the uploaded original and its file. Replace only the obsolete artwork
-- inspected on the live site; do not overwrite a newer operator replacement.
INSERT INTO "Banner" ("id", "type", "title", "image", "sortOrder", "active", "endsAt", "createdAt", "updatedAt")
SELECT 'seasonal-new-year-2026', 'HERO', 'Новогодняя подборка инструментов', '/header-themes/new-year-light.webp', 0, true,
       '2027-01-11 00:00:00'::timestamp, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Banner" WHERE "type" = 'HERO' AND "sortOrder" = 0 AND "active" = true
                  AND "image" <> '/uploads/1793198916348-44993a25-3da9-4ad3-9025-7ed663549ba9.png');
UPDATE "Banner" SET "active" = false, "updatedAt" = CURRENT_TIMESTAMP
WHERE "type" = 'HERO' AND "sortOrder" = 0 AND "image" = '/uploads/1793198916348-44993a25-3da9-4ad3-9025-7ed663549ba9.png';

-- This date retires Christmas decoration, not a promise about discount validity.
UPDATE "HeaderCampaign" SET "endsAt" = '2027-01-11 00:00:00'::timestamp
WHERE "id" = 'main' AND "theme" = 'new-year' AND "endsAt" IS NULL;
