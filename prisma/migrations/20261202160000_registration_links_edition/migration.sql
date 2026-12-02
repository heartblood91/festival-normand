-- Registration links belong to an edition. Existing rows are the current
-- edition's (latest saved edition, or the code default 2027).
ALTER TABLE "registration_links" ADD COLUMN "edition_year" INTEGER;

UPDATE "registration_links"
SET "edition_year" = COALESCE((SELECT MAX("year") FROM "editions"), 2027);

ALTER TABLE "registration_links" ALTER COLUMN "edition_year" SET NOT NULL;

DROP INDEX IF EXISTS "registration_links_department_key";

CREATE UNIQUE INDEX "registration_links_edition_year_department_key" ON "registration_links"("edition_year", "department");
