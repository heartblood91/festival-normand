-- Share links now carry the public event ids themselves (/parcours?etapes=…): nothing reads
-- or writes this table any more. It only ever held lists of public event ids.
DROP TABLE "travel_books";
