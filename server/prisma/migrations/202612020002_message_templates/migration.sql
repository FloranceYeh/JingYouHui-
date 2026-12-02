-- AlterTable
ALTER TABLE `Message` ADD COLUMN `targetType` VARCHAR(191) NULL,
    ADD COLUMN `templateKey` VARCHAR(191) NULL,
    ADD COLUMN `templateParams` JSON NULL;
