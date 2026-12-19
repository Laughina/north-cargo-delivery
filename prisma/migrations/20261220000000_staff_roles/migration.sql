ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'dispatcher';
UPDATE "User" SET "role" = 'admin' WHERE "login" = 'admin';
