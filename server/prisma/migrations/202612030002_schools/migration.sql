CREATE TABLE `School` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  UNIQUE INDEX `School_name_key` (`name`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `School` (`id`, `name`) VALUES
  (1, '安徽师范大学'), (2, '安徽大学'), (3, '合肥工业大学');

-- Backfill the single-school installation before making school membership mandatory.
ALTER TABLE `User` ADD COLUMN `schoolId` INTEGER NOT NULL DEFAULT 1,
  DROP INDEX `User_studentId_key`,
  ADD UNIQUE INDEX `User_schoolId_studentId_key` (`schoolId`, `studentId`),
  ADD CONSTRAINT `User_schoolId_fkey` FOREIGN KEY (`schoolId`) REFERENCES `School`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `AdmissionApplication` ADD COLUMN `schoolId` INTEGER NOT NULL DEFAULT 1,
  DROP INDEX `AdmissionApplication_studentId_key`,
  ADD UNIQUE INDEX `AdmissionApplication_schoolId_studentId_key` (`schoolId`, `studentId`),
  ADD CONSTRAINT `AdmissionApplication_schoolId_fkey` FOREIGN KEY (`schoolId`) REFERENCES `School`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Competition` ADD COLUMN `schoolId` INTEGER NOT NULL DEFAULT 1,
  ADD INDEX `Competition_schoolId_status_createdAt_idx` (`schoolId`, `status`, `createdAt`),
  ADD CONSTRAINT `Competition_schoolId_fkey` FOREIGN KEY (`schoolId`) REFERENCES `School`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `User` ALTER COLUMN `schoolId` DROP DEFAULT;
ALTER TABLE `AdmissionApplication` ALTER COLUMN `schoolId` DROP DEFAULT;
ALTER TABLE `Competition` ALTER COLUMN `schoolId` DROP DEFAULT;
