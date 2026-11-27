-- AlterTable
ALTER TABLE "events" ADD COLUMN     "children_price_max" DOUBLE PRECISION,
ADD COLUMN     "children_price_min" DOUBLE PRECISION,
ADD COLUMN     "children_pricing_type" "PricingType" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "children_pricing_type_set_by_editor" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: the old FREE already meant "free for everyone" (every tariff free), so
-- children are free too, with the same editor lock. PAID and UNKNOWN say nothing
-- about children: they stay UNKNOWN. The Tourinsoft sync recomputes both prices of
-- every unlocked offer on its next run, including offers unchanged upstream.
UPDATE "events"
SET "children_pricing_type" = 'FREE'::"PricingType",
    "children_pricing_type_set_by_editor" = "pricing_type_set_by_editor"
WHERE "pricing_type" = 'FREE'::"PricingType";
