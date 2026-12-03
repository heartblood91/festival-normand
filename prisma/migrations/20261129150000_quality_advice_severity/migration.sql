-- "Tarif inconnu" and "Texte alternatif absent" become advice (INFO): stored rows follow
-- without waiting for a full re-check.
UPDATE "quality_issues" SET "severity" = 'INFO' WHERE "code" IN ('PRICING_UNKNOWN', 'COVER_ALT_MISSING');
