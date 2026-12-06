-- AlterTable
ALTER TABLE `trophies` MODIFY `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_sentence_history` MODIFY `is_reviewed` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `learning_preference` ENUM('more_new', 'more_review', 'balance') NOT NULL DEFAULT 'balance';
