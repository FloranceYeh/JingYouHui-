-- CreateTable
CREATE TABLE `ExchangeRoom` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `schoolId` INTEGER NOT NULL,
    `hostId` INTEGER NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `body` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `durationMinutes` INTEGER NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `voiceEnabled` BOOLEAN NOT NULL DEFAULT false,
    `speakerId` INTEGER NULL,

    INDEX `ExchangeRoom_schoolId_endsAt_idx`(`schoolId`, `endsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExchangeMedia` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `roomId` INTEGER NOT NULL,
    `filename` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,

    UNIQUE INDEX `ExchangeMedia_filename_key`(`filename`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExchangeComment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `roomId` INTEGER NOT NULL,
    `authorId` INTEGER NOT NULL,
    `body` TEXT NOT NULL,
    `hidden` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ExchangeComment_roomId_hidden_id_idx`(`roomId`, `hidden`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExchangeMicRequest` (
    `roomId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,

    PRIMARY KEY (`roomId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ExchangeAudio` (
    `seq` INTEGER NOT NULL AUTO_INCREMENT,
    `roomId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `mime` VARCHAR(32) NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ExchangeAudio_roomId_seq_idx`(`roomId`, `seq`),
    INDEX `ExchangeAudio_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`seq`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ExchangeRoom` ADD CONSTRAINT `ExchangeRoom_schoolId_fkey` FOREIGN KEY (`schoolId`) REFERENCES `School`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeRoom` ADD CONSTRAINT `ExchangeRoom_hostId_fkey` FOREIGN KEY (`hostId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeRoom` ADD CONSTRAINT `ExchangeRoom_speakerId_fkey` FOREIGN KEY (`speakerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeMedia` ADD CONSTRAINT `ExchangeMedia_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `ExchangeRoom`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeComment` ADD CONSTRAINT `ExchangeComment_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `ExchangeRoom`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeComment` ADD CONSTRAINT `ExchangeComment_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeMicRequest` ADD CONSTRAINT `ExchangeMicRequest_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `ExchangeRoom`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeMicRequest` ADD CONSTRAINT `ExchangeMicRequest_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExchangeAudio` ADD CONSTRAINT `ExchangeAudio_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `ExchangeRoom`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
