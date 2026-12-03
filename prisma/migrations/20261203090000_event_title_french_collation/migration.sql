-- Neon databases collate in C.UTF-8 (byte order): "Église" sorted after "Zoo" and
-- apostrophes before letters. French ICU order for the admin's title sort.
ALTER TABLE "events" ALTER COLUMN "title_fr" SET DATA TYPE TEXT COLLATE "fr-x-icu";
