/*
  Warnings:

  - You are about to alter the column `translation` on the `ai_dict` table. The data in that column could be lost. The data in that column will be cast from `VarChar(2000)` to `VarChar(1000)`.

*/
-- AlterTable
ALTER TABLE `ai_dict` MODIFY `translation` VARCHAR(1000) NOT NULL;

-- AlterTable
ALTER TABLE `trophies` MODIFY `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_sentence_history` MODIFY `is_reviewed` TINYINT UNSIGNED NOT NULL DEFAULT false;
