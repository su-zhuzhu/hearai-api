/*
  Warnings:

  - Added the required column `sub_type` to the `user_notifications` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `trophies` MODIFY `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_notifications` ADD COLUMN `sub_type` VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE `user_sentence_history` MODIFY `is_reviewed` TINYINT UNSIGNED NOT NULL DEFAULT false;
