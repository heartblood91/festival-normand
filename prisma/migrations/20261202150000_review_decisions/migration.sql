-- Provenance of review decisions: the AI now decides the clear cases.
CREATE TYPE "ReviewDecider" AS ENUM ('AI', 'EDITOR');

ALTER TABLE "event_reviews"
  ADD COLUMN "ai_confidence" DOUBLE PRECISION,
  ADD COLUMN "ai_category" TEXT,
  ADD COLUMN "ai_model" TEXT,
  ADD COLUMN "ai_advised_at" TIMESTAMP(3),
  ADD COLUMN "decided_by" "ReviewDecider",
  ADD COLUMN "decided_by_id" TEXT,
  ADD COLUMN "decided_by_name" TEXT;

-- Until now only editors could publish or refuse a review.
UPDATE "event_reviews" SET "decided_by" = 'EDITOR' WHERE "status" <> 'PENDING';

CREATE INDEX "event_reviews_decided_by_status_idx" ON "event_reviews"("decided_by", "status");
