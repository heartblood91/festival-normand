-- CreateEnum
CREATE TYPE "QualityProposalStatus" AS ENUM ('PROPOSED', 'ACCEPTED', 'REJECTED', 'STALE', 'NOT_FOUND');

-- CreateEnum
CREATE TYPE "QualityAgentRunStatus" AS ENUM ('RUNNING', 'DONE', 'CANCELLED', 'FAILED');

-- CreateTable
CREATE TABLE "quality_proposals" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "issue_key" TEXT NOT NULL,
    "issue_code" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "value" TEXT,
    "value_en" TEXT,
    "source" TEXT NOT NULL,
    "source_quote" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL,
    "rationale" TEXT,
    "model" TEXT,
    "base_hash" TEXT NOT NULL,
    "status" "QualityProposalStatus" NOT NULL DEFAULT 'PROPOSED',
    "run_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "decided_by_id" TEXT,
    "decided_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quality_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_agent_runs" (
    "id" TEXT NOT NULL,
    "status" "QualityAgentRunStatus" NOT NULL DEFAULT 'RUNNING',
    "batch" BOOLEAN NOT NULL DEFAULT true,
    "event_ids" TEXT[],
    "processed_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "proposal_count" INTEGER NOT NULL DEFAULT 0,
    "not_found_count" INTEGER NOT NULL DEFAULT 0,
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "ai_calls" INTEGER NOT NULL DEFAULT 0,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost_usd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "max_cost_usd" DOUBLE PRECISION NOT NULL,
    "model" TEXT,
    "last_error" TEXT,
    "started_by_id" TEXT,
    "started_by_name" TEXT,
    "worker_token" TEXT,
    "heartbeat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "quality_agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quality_proposals_event_id_status_idx" ON "quality_proposals"("event_id", "status");

-- CreateIndex
CREATE INDEX "quality_proposals_status_field_idx" ON "quality_proposals"("status", "field");

-- CreateIndex
CREATE INDEX "quality_proposals_run_id_idx" ON "quality_proposals"("run_id");

-- CreateIndex
CREATE INDEX "quality_agent_runs_status_idx" ON "quality_agent_runs"("status");

-- AddForeignKey
ALTER TABLE "quality_proposals" ADD CONSTRAINT "quality_proposals_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

