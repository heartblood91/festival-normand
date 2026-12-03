-- Department scope of an editor: empty means national (every department).
ALTER TABLE "auth_users" ADD COLUMN "departments" "Department"[] NOT NULL DEFAULT ARRAY[]::"Department"[];
