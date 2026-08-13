-- DropForeignKey
ALTER TABLE `findings` DROP FOREIGN KEY `findings_personnelId_fkey`;

-- DropIndex
DROP INDEX `findings_personnelId_idx` ON `findings`;

-- AlterTable
ALTER TABLE `findings` DROP COLUMN `personnelId`,
    MODIFY `targetType` ENUM('DEPARTMENT', 'BRANCH', 'POSITION', 'USER', 'ORGANIZATION') NOT NULL,
    MODIFY `targetLabel` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `finding_responses` MODIFY `assigneeId` INTEGER NOT NULL;
