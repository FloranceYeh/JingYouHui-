CREATE TABLE `CompetitionFollow` (
    `competitionId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `deadlineNotified` BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (`competitionId`, `userId`),
    INDEX `CompetitionFollow_userId_idx` (`userId`),
    CONSTRAINT `CompetitionFollow_competitionId_fkey` FOREIGN KEY (`competitionId`) REFERENCES `Competition`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `CompetitionFollow_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Team` ADD COLUMN `recruitmentVersion` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `Message`
    MODIFY `type` ENUM('APPLY', 'AUDIT_RESULT', 'TEAM_UPDATE', 'SYSTEM', 'COMPETITION_FOLLOW') NOT NULL,
    ADD COLUMN `followEventKey` VARCHAR(80) NULL,
    ADD COLUMN `followSchoolId` INTEGER NULL,
    ADD UNIQUE INDEX `Message_userId_followEventKey_key` (`userId`, `followEventKey`);
