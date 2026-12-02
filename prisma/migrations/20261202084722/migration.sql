-- AlterTable
ALTER TABLE `sentences` ADD COLUMN `activity_id` BIGINT UNSIGNED NULL,
    ADD COLUMN `speakers` VARCHAR(400) NULL;

-- CreateTable
CREATE TABLE `trophies` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `trophy_type` ENUM('gold', 'silver', 'bronze') NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `desc` VARCHAR(200) NOT NULL DEFAULT '',
    `event` ENUM('login_days', 'new_sentence_count') NOT NULL,
    `threshold` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `is_hidden` TINYINT UNSIGNED NOT NULL DEFAULT false,
    `status` ENUM('active', 'inactive') NOT NULL,
    `sort` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `trophies_id_key`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_trophies` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `trophy_id` BIGINT UNSIGNED NOT NULL,
    `trophy_type` ENUM('gold', 'silver', 'bronze') NOT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `user_trophies_user_id_trophy_id_key`(`user_id`, `trophy_id`),
    UNIQUE INDEX `user_trophies_id_key`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_metrics` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `login_days` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `last_login_date` INTEGER NOT NULL DEFAULT 0,
    `new_sentence_count` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `user_metrics_user_id_key`(`user_id`),
    UNIQUE INDEX `user_metrics_id_key`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_notifications` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `type` ENUM('system', 'trophy_unlocked') NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `content` VARCHAR(255) NOT NULL DEFAULT '',
    `read_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `user_notifications_id_key`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activities` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `desc` VARCHAR(200) NOT NULL DEFAULT '',
    `cover` VARCHAR(200) NOT NULL,
    `start_date` INTEGER UNSIGNED NULL,
    `end_date` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `activities_name_key`(`name`),
    UNIQUE INDEX `activities_id_key`(`id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `sentences_activity_id_idx` ON `sentences`(`activity_id`);

-- AddForeignKey
ALTER TABLE `sentences` ADD CONSTRAINT `sentences_activity_id_fkey` FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
