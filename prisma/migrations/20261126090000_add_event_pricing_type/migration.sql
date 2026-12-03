-- CreateEnum
CREATE TYPE "PricingType" AS ENUM ('UNKNOWN', 'FREE', 'PAID');

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "pricing_type" "PricingType" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "pricing_type_set_by_editor" BOOLEAN NOT NULL DEFAULT false;

-- Backfill from the existing free text. Only a plain "Gratuit…" with no amount
-- and no paid part is free; any other text is shown as is (PAID); no text stays
-- UNKNOWN ("Non communiqué") instead of being read as free.
UPDATE "events"
SET "pricing_type" = CASE
  WHEN "pricing_fr" ~* '^\s*gratuit' AND "pricing_fr" !~ '[0-9]' AND "pricing_fr" !~* 'payant'
    THEN 'FREE'::"PricingType"
  ELSE 'PAID'::"PricingType"
END
WHERE NULLIF(BTRIM("pricing_fr"), '') IS NOT NULL;
