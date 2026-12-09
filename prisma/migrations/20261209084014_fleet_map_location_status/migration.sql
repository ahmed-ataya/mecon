-- AlterTable
ALTER TABLE "Contract" ADD COLUMN     "siteLatitude" DOUBLE PRECISION,
ADD COLUMN     "siteLongitude" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN     "fleetStatus" TEXT,
ADD COLUMN     "fleetStatusChangedAt" TIMESTAMP(3),
ADD COLUMN     "fleetStatusChangedBy" TEXT;
