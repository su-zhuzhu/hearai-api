/*
  Warnings:

  - The values [platinum] on the enum `user_trophies_trophy_type` will be removed. If these variants are still used in the database, this will fail.
  - The values [platinum] on the enum `user_trophies_trophy_type` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterTable
ALTER TABLE `trophies` MODIFY `trophy_type` ENUM('platinum ', 'gold', 'silver', 'bronze') NOT NULL,
    MODIFY `event` ENUM('login_days', 'new_sentence_count', 'login_streak_days') NOT NULL,
    MODIFY `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_metrics` ADD COLUMN `login_streak_days` INTEGER UNSIGNED NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `user_sentence_history` MODIFY `is_reviewed` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_trophies` MODIFY `trophy_type` ENUM('platinum ', 'gold', 'silver', 'bronze') NOT NULL;
