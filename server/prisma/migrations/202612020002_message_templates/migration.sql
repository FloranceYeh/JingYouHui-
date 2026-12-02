-- AlterTable
ALTER TABLE `message` ADD COLUMN `targetType` VARCHAR(191) NULL,
    ADD COLUMN `templateKey` VARCHAR(191) NULL,
    ADD COLUMN `templateParams` JSON NULL;
