-- Open assistant answers whose issue is gone (an alt text written by the
-- automatic pass, a field fixed by hand) can no longer apply.
UPDATE "quality_proposals" AS qp
SET "status" = 'STALE', "updated_at" = NOW()
WHERE qp."status" IN ('PROPOSED', 'NOT_FOUND')
  AND NOT EXISTS (
    SELECT 1 FROM "quality_issues" AS qi
    WHERE qi."event_id" = qp."event_id" AND qi."key" = qp."issue_key"
  );
