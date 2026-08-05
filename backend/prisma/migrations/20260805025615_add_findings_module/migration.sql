-- CreateTable
CREATE TABLE `findings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `branchId` INTEGER NOT NULL,
    `personnelId` INTEGER NOT NULL,
    `description` TEXT NOT NULL,
    `recommendation` TEXT NOT NULL,
    `deadline` DATETIME(3) NOT NULL,
    `policyId` INTEGER NULL,
    `ownerTeam` ENUM('AUDIT', 'COMPLIANCE') NOT NULL,
    `assignedOfficerId` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE') NOT NULL DEFAULT 'PENDING',
    `createdById` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `findings_code_key`(`code`),
    INDEX `findings_branchId_idx`(`branchId`),
    INDEX `findings_personnelId_idx`(`personnelId`),
    INDEX `findings_status_idx`(`status`),
    INDEX `findings_ownerTeam_idx`(`ownerTeam`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `finding_responses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `findingId` INTEGER NOT NULL,
    `submittedById` INTEGER NOT NULL,
    `note` TEXT NOT NULL,
    `targetComplianceDate` DATETIME(3) NOT NULL,
    `complianceStatus` ENUM('PENDING', 'COMPLIED') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `finding_responses_findingId_idx`(`findingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `finding_response_attachments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `responseId` INTEGER NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileUrl` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NULL,
    `mimeType` VARCHAR(191) NULL,
    `uploadedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `finding_reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `findingId` INTEGER NOT NULL,
    `findingResponseId` INTEGER NOT NULL,
    `reviewedById` INTEGER NOT NULL,
    `verdict` ENUM('VERIFIED_COMPLIANCE', 'NOT_ACCEPTABLE') NOT NULL,
    `note` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `finding_reviews_findingResponseId_key`(`findingResponseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_personnelId_fkey` FOREIGN KEY (`personnelId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_policyId_fkey` FOREIGN KEY (`policyId`) REFERENCES `policies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_assignedOfficerId_fkey` FOREIGN KEY (`assignedOfficerId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `findings` ADD CONSTRAINT `findings_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_responses` ADD CONSTRAINT `finding_responses_findingId_fkey` FOREIGN KEY (`findingId`) REFERENCES `findings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_responses` ADD CONSTRAINT `finding_responses_submittedById_fkey` FOREIGN KEY (`submittedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_response_attachments` ADD CONSTRAINT `finding_response_attachments_responseId_fkey` FOREIGN KEY (`responseId`) REFERENCES `finding_responses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_reviews` ADD CONSTRAINT `finding_reviews_findingId_fkey` FOREIGN KEY (`findingId`) REFERENCES `findings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_reviews` ADD CONSTRAINT `finding_reviews_findingResponseId_fkey` FOREIGN KEY (`findingResponseId`) REFERENCES `finding_responses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finding_reviews` ADD CONSTRAINT `finding_reviews_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
