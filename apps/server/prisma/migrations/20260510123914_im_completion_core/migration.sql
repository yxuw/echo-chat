-- AlterTable
ALTER TABLE `ConversationMember` ADD COLUMN `pinnedAt` DATETIME(3) NULL,
    ADD COLUMN `role` ENUM('OWNER', 'ADMIN', 'MEMBER') NOT NULL DEFAULT 'MEMBER';

-- AlterTable
ALTER TABLE `Message` MODIFY `type` ENUM('TEXT', 'IMAGE', 'AUDIO', 'FILE', 'SYSTEM') NOT NULL DEFAULT 'TEXT';

-- CreateTable
CREATE TABLE `MessageDeletion` (
    `id` VARCHAR(191) NOT NULL,
    `messageId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `deletedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MessageDeletion_userId_idx`(`userId`),
    UNIQUE INDEX `MessageDeletion_messageId_userId_key`(`messageId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `MessageDeletion` ADD CONSTRAINT `MessageDeletion_messageId_fkey` FOREIGN KEY (`messageId`) REFERENCES `Message`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MessageDeletion` ADD CONSTRAINT `MessageDeletion_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
