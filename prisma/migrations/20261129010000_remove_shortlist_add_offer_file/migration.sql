-- 2026-11-29: the "Shortlisted" step is removed, and an offer can carry a file (for example the contract).

-- 1. Applications on the shortlist go back to "New" (APPLIED) before the value disappears.
UPDATE "hiring_applications" SET "status" = 'APPLIED' WHERE "status" = 'REVIEWING';
-- The Shortlisted step is gone, so its old history rows go too (the owner chose to remove it fully).
DELETE FROM "hiring_application_events" WHERE "type" = 'shortlisted';

-- 2. Drop REVIEWING from the status type. PostgreSQL cannot remove one value from an enum,
--    so the type is rebuilt without it and the column is moved over.
ALTER TYPE "HiringApplicationStatus" RENAME TO "HiringApplicationStatus_old";
CREATE TYPE "HiringApplicationStatus" AS ENUM ('APPLIED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED', 'DECLINED', 'WITHDRAWN');
ALTER TABLE "hiring_applications" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "hiring_applications" ALTER COLUMN "status" TYPE "HiringApplicationStatus" USING ("status"::text::"HiringApplicationStatus");
ALTER TABLE "hiring_applications" ALTER COLUMN "status" SET DEFAULT 'APPLIED';
DROP TYPE "HiringApplicationStatus_old";

-- 3. The file sent with an offer (stored privately; only the candidate, the post's recruiter and admins can open it).
ALTER TABLE "hiring_applications"
  ADD COLUMN "offerFileUrl" TEXT,
  ADD COLUMN "offerFileName" TEXT,
  ADD COLUMN "offerFileMimeType" TEXT,
  ADD COLUMN "offerFileSize" INTEGER;
