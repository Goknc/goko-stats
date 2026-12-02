-- AlterTable
ALTER TABLE "matches" ADD COLUMN     "funFacts" JSONB,
ADD COLUMN     "metadataSyncedAt" TIMESTAMP(3),
ADD COLUMN     "refereeId" INTEGER;

-- AlterTable
ALTER TABLE "teams" ADD COLUMN     "managerFormation" TEXT,
ADD COLUMN     "managerProfile" TEXT;

-- CreateTable
CREATE TABLE "standings" (
    "id" SERIAL NOT NULL,
    "leagueId" INTEGER NOT NULL,
    "seasonId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,
    "teamName" TEXT NOT NULL,
    "groupName" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "played" INTEGER NOT NULL,
    "won" INTEGER NOT NULL,
    "drawn" INTEGER NOT NULL,
    "lost" INTEGER NOT NULL,
    "gf" INTEGER NOT NULL,
    "ga" INTEGER NOT NULL,
    "pts" INTEGER NOT NULL,
    "form" TEXT,
    "zone" TEXT,
    "zoneType" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "standings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referees" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT,
    "matches" INTEGER,
    "avgYellow" DOUBLE PRECISION,
    "avgRed" DOUBLE PRECISION,
    "avgFouls" DOUBLE PRECISION,
    "avgGoals" DOUBLE PRECISION,
    "careerGames" INTEGER,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "referees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_posts" (
    "id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "title" TEXT,
    "thumbnail" TEXT,
    "account" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "teamIds" INTEGER[],
    "eventIds" INTEGER[],

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "standings_teamId_idx" ON "standings"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "standings_seasonId_groupName_teamId_key" ON "standings"("seasonId", "groupName", "teamId");

-- CreateIndex
CREATE INDEX "social_posts_publishedAt_idx" ON "social_posts"("publishedAt");
