-- CreateEnum
CREATE TYPE "QualitySeverity" AS ENUM ('ERROR', 'WARNING', 'INFO');

-- CreateTable
CREATE TABLE "quality_issues" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "severity" "QualitySeverity" NOT NULL,
    "message_fr" TEXT NOT NULL,
    "message_en" TEXT NOT NULL,
    "suggestion" TEXT,
    "value_hash" TEXT NOT NULL,
    "related_event_id" TEXT,
    "dismissed_at" TIMESTAMP(3),
    "dismissed_by_id" TEXT,
    "dismissed_by_name" TEXT,
    "dismiss_note" TEXT,
    "detected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quality_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quality_issues_code_idx" ON "quality_issues"("code");

-- CreateIndex
CREATE INDEX "quality_issues_severity_dismissed_at_idx" ON "quality_issues"("severity", "dismissed_at");

-- CreateIndex
CREATE UNIQUE INDEX "quality_issues_event_id_key_key" ON "quality_issues"("event_id", "key");

-- AddForeignKey
ALTER TABLE "quality_issues" ADD CONSTRAINT "quality_issues_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

