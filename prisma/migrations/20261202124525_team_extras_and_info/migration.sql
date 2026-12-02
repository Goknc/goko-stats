-- AlterTable
ALTER TABLE "matches" ADD COLUMN     "teamExtrasAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "team_match_stats" ADD COLUMN     "bigChances" INTEGER,
ADD COLUMN     "goalKicks" INTEGER,
ADD COLUMN     "passes" INTEGER,
ADD COLUMN     "possession" INTEGER,
ADD COLUMN     "saves" INTEGER,
ADD COLUMN     "tackles" INTEGER,
ADD COLUMN     "throwIns" INTEGER,
ADD COLUMN     "xg" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "teams" ADD COLUMN     "country" TEXT,
ADD COLUMN     "infoSyncedAt" TIMESTAMP(3),
ADD COLUMN     "managerId" INTEGER,
ADD COLUMN     "managerName" TEXT,
ADD COLUMN     "shortName" TEXT,
ADD COLUMN     "venueBuiltYear" INTEGER,
ADD COLUMN     "venueCapacity" INTEGER,
ADD COLUMN     "venueCity" TEXT,
ADD COLUMN     "venueId" INTEGER,
ADD COLUMN     "venueName" TEXT;
