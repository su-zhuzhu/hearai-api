/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `trophies` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `trophies` MODIFY `trophy_type` ENUM('platinum ', 'gold', 'silver', 'bronze') NOT NULL,
    MODIFY `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_sentence_history` MODIFY `is_reviewed` TINYINT UNSIGNED NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user_trophies` MODIFY `trophy_type` ENUM('platinum ', 'gold', 'silver', 'bronze') NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `trophies_name_key` ON `trophies`(`name`);
