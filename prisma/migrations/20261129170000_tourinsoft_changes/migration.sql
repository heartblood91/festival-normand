-- CreateEnum
CREATE TYPE "TourinsoftChangeStatus" AS ENUM ('PENDING', 'ACCEPTED', 'KEPT');

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "editor_edited_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tourinsoft_snapshot" JSONB;

-- CreateTable
CREATE TABLE "tourinsoft_changes" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "previous_value" TEXT,
    "editor_value" TEXT,
    "upstream_value" TEXT,
    "status" "TourinsoftChangeStatus" NOT NULL DEFAULT 'PENDING',
    "detected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "resolved_by_id" TEXT,
    "resolved_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourinsoft_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tourinsoft_changes_event_id_status_idx" ON "tourinsoft_changes"("event_id", "status");

-- CreateIndex
CREATE INDEX "tourinsoft_changes_status_field_idx" ON "tourinsoft_changes"("status", "field");

-- AddForeignKey
ALTER TABLE "tourinsoft_changes" ADD CONSTRAINT "tourinsoft_changes_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: a Tourinsoft title or description that differs from its imported source
-- and was never AI-corrected can only come from an editor. The other fields have no
-- baseline yet: the first sync compares them with the feed (lib/tourinsoft/sync.ts).
UPDATE "events"
SET "editor_edited_fields" = array_append("editor_edited_fields", 'titleFr')
WHERE "tourinsoft_id" IS NOT NULL
  AND "texts_corrected_at" IS NULL
  AND "source_title_fr" IS NOT NULL
  AND btrim("title_fr") <> btrim("source_title_fr");

-- Saving the form turns a plain description into HTML: compare the text only.
UPDATE "events"
SET "editor_edited_fields" = array_append("editor_edited_fields", 'descriptionFr')
WHERE "tourinsoft_id" IS NOT NULL
  AND "texts_corrected_at" IS NULL
  AND "source_description_fr" IS NOT NULL
  AND btrim(regexp_replace(regexp_replace("description_fr", '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'))
    <> btrim(regexp_replace(regexp_replace("source_description_fr", '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
