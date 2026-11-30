-- AlterTable
ALTER TABLE "events" ADD COLUMN     "human_action_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "photos" ADD COLUMN     "source_url" TEXT;

-- Backfill: an event counts as touched by an editor when the database keeps a
-- trace of it. `updated_at` is no clue (the sync moves it). When unsure, the
-- event is marked: a marked event only asks before taking a Tourinsoft update,
-- an unmarked one would silently lose the editor's work.
UPDATE "events" e
SET "human_action_at" = NOW()
WHERE e."human_action_at" IS NULL
  AND (
    -- Created in the admin, not by an import.
    (e."tourinsoft_id" IS NULL AND e."source_title_fr" IS NULL)
    -- Fields the editor changed, or pricing chosen by hand.
    OR cardinality(e."editor_edited_fields") > 0
    OR e."pricing_type_set_by_editor"
    OR e."children_pricing_type_set_by_editor"
    -- Unpublished by hand, or published well after the import (imports publish at once).
    OR e."unpublished_at" IS NOT NULL
    OR (e."published_at" IS NOT NULL AND e."published_at" > e."created_at" + INTERVAL '5 minutes')
    -- Editor-owned content the sync never writes.
    OR e."featured"
    OR e."accessible"
    OR e."history_url" IS NOT NULL
    OR e."pass_patrimoine_url" IS NOT NULL
    OR e."fundraising_url" IS NOT NULL
    OR NULLIF(TRIM(e."cover_image_alt_fr"), '') IS NOT NULL
    -- A cover that is not one of the imported photos was chosen in the admin.
    OR (
      e."cover_image" IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM "photos" p WHERE p."event_id" = e."id" AND p."url" = e."cover_image")
    )
    OR EXISTS (SELECT 1 FROM "_event_themes" t WHERE t."A" = e."id")
    OR EXISTS (SELECT 1 FROM "event_associations" a WHERE a."event_id" = e."id")
    -- Decisions recorded with an editor's name.
    OR EXISTS (
      SELECT 1 FROM "tourinsoft_changes" c
      WHERE c."event_id" = e."id" AND c."status" <> 'PENDING' AND c."resolved_by_id" IS NOT NULL
    )
    OR EXISTS (
      SELECT 1 FROM "quality_proposals" q
      WHERE q."event_id" = e."id" AND q."decided_by_id" IS NOT NULL
    )
    OR EXISTS (
      SELECT 1 FROM "quality_issues" i
      WHERE i."event_id" = e."id" AND i."dismissed_by_id" IS NOT NULL
    )
  );
