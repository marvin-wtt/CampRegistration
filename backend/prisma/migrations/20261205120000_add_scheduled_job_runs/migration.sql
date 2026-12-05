-- CreateTable
CREATE TABLE `scheduled_job_runs` (
    `name` VARCHAR(255) NOT NULL,
    `run_at` DATETIME(0) NOT NULL,

    PRIMARY KEY (`name`, `run_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
