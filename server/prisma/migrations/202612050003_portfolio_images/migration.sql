CREATE TABLE `PortfolioImage` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` INTEGER NOT NULL,
  `section` ENUM('achievements', 'experience') NOT NULL,
  `filename` VARCHAR(191) NOT NULL,

  UNIQUE INDEX `PortfolioImage_filename_key`(`filename`),
  INDEX `PortfolioImage_userId_section_id_idx`(`userId`, `section`, `id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `PortfolioImage_userId_fkey` FOREIGN KEY (`userId`)
    REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
