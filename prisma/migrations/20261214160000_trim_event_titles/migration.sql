-- Strip leading/trailing whitespace (incl. non-breaking spaces) left by earlier imports and the admin form.
UPDATE "events"
SET "title_fr" = regexp_replace("title_fr", '^[\s  ]+|[\s  ]+$', '', 'g')
WHERE "title_fr" ~ '^[\s  ]|[\s  ]$';

UPDATE "events"
SET "title_en" = regexp_replace("title_en", '^[\s  ]+|[\s  ]+$', '', 'g')
WHERE "title_en" ~ '^[\s  ]|[\s  ]$';
