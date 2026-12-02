CREATE TABLE `AdmissionApplication` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `studentId` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `college` VARCHAR(191) NOT NULL,
    `grade` VARCHAR(191) NOT NULL,
    `major` VARCHAR(191) NOT NULL,
    `skillTags` JSON NOT NULL,
    `competitionExperience` TEXT NOT NULL,
    `teamworkAnswer` TEXT NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `rejectReason` TEXT NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `AdmissionApplication_studentId_key`(`studentId`),
    INDEX `AdmissionApplication_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AuditLog` MODIFY `targetType` ENUM('COMPETITION', 'RECRUIT', 'ADMISSION') NOT NULL;
