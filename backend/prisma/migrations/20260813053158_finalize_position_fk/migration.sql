-- DropForeignKey
ALTER TABLE `users` DROP FOREIGN KEY `users_positionId_fkey`;

-- AlterTable
ALTER TABLE `users` DROP COLUMN `position`,
    MODIFY `positionId` INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_positionId_fkey` FOREIGN KEY (`positionId`) REFERENCES `positions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
