-- AlterTable
ALTER TABLE `policies` ADD COLUMN `descriptionImageMimeType` VARCHAR(191) NULL,
    ADD COLUMN `descriptionImageUrl` VARCHAR(191) NULL,
    ADD COLUMN `memoDate` DATETIME(3) NULL,
    ADD COLUMN `memoNumber` VARCHAR(191) NULL,
    ADD COLUMN `publishDate` DATETIME(3) NULL,
    MODIFY `description` TEXT NULL;
