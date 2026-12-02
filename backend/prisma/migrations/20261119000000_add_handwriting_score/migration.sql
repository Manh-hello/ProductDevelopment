-- AlterTable
ALTER TABLE `handwriting_attempts`
    ADD COLUMN `score` INTEGER NULL,
    ADD COLUMN `quality` TINYINT NULL,
    ADD COLUMN `used_at` DATETIME(3) NULL;
