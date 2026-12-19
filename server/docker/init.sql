-- Runs once, when the volume is new: the tests' own database.
CREATE DATABASE IF NOT EXISTS it4409_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON it4409_test.* TO 'it4409'@'%';
