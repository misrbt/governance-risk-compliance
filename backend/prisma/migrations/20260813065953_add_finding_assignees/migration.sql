-- DropForeignKey
ALTER TABLE `findings` DROP FOREIGN KEY `findings_branchId_fkey`;

-- AlterTable
ALTER TABLE `finding_responses` ADD COLUMN `assigneeId` INTEGER NULL;

-- AlterTable
ALTER TABLE `findings` ADD COLUMN `targetLabel` VARCHAR(191) NULL,
    ADD COLUMN `targetRefId` INTEGER NULL,
    ADD COLUMN `targetType` ENUM('DEPARTMENT', 'BRANCH', 'POSITION', 'USER', 'ORGANIZATION') NULL,
    MODIFY `branchId` INTEGER NULL;

-- CreateTable
CREATE TABLE `finding_assignees` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `findingId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `finding_assignees_findingId_idx`(`findingId`),
    INDEX `finding_assignees_userId_idx`(`userId`),
    UNIQUE INDEX `finding_assignees_findingId_userId_key`(`findingId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `finding_responses_assigneeId_idx` ON `finding_responses`(`assigneeId`);

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_assignees` ADD CONSTRAINT `finding_assignees_findingId_fkey` FOREIGN KEY (`findingId`) REFERENCES `findings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_assignees` ADD CONSTRAINT `finding_assignees_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_responses` ADD CONSTRAINT `finding_responses_assigneeId_fkey` FOREIGN KEY (`assigneeId`) REFERENCES `finding_assignees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
