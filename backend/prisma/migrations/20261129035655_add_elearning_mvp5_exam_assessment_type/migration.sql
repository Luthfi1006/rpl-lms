-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('QUIZ', 'UTS', 'UAS');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'EXAM_PUBLISHED';

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "assessment_type" "AssessmentType" NOT NULL DEFAULT 'QUIZ';

-- CreateIndex
CREATE INDEX "quizzes_assessment_type_idx" ON "quizzes"("assessment_type");
