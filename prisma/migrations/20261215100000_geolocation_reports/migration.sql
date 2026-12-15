-- CreateTable
CREATE TABLE "geolocation_reports" (
    "day" DATE NOT NULL,
    "source" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "browser" TEXT NOT NULL,
    "os" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "geolocation_reports_pkey" PRIMARY KEY ("day","source","outcome","permission","browser","os")
);
