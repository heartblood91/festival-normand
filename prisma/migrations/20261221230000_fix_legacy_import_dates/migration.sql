-- Events imported from the former site were read in the server's time zone:
-- a calendar day like 30 May was stored as 29 May 22:00 (23:00 in winter).
-- Event dates are calendar days at UTC midnight (times live in time_start/time_end),
-- so a 22:00 or 23:00 start can only be such a shifted day: move it, and its end
-- when shifted the same way, to the next midnight.
UPDATE "events"
SET
  "date_start" = date_trunc('day', "date_start") + interval '1 day',
  "date_end" = CASE
    WHEN "date_end"::time IN ('22:00:00', '23:00:00')
      THEN date_trunc('day', "date_end") + interval '1 day'
    ELSE "date_end"
  END
WHERE "date_start"::time IN ('22:00:00', '23:00:00');
