-- CreateEnum
CREATE TYPE "MentorTone" AS ENUM ('casual', 'formal');

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "tone" "MentorTone" NOT NULL DEFAULT 'casual';
