-- AlterTable
ALTER TABLE "events" ADD COLUMN     "cover_image_alt_by_ai" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cover_image_alt_failed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "gallery_photos" ADD COLUMN     "alt_by_ai" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "alt_failed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "news" ADD COLUMN     "cover_image_alt_by_ai" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cover_image_alt_failed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "photos" ADD COLUMN     "alt_by_ai" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "alt_en" TEXT,
ADD COLUMN     "alt_failed_at" TIMESTAMP(3),
ADD COLUMN     "alt_fr" TEXT;
