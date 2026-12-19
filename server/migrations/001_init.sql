CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(20)  NOT NULL,
  display_name  VARCHAR(24)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash    BINARY(32)      PRIMARY KEY,
  user_id       BIGINT UNSIGNED NOT NULL,
  created_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_used_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    DATETIME(3)     NOT NULL,
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS matches (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room          VARCHAR(24)  NOT NULL,
  map           VARCHAR(40)  NOT NULL,
  layout        SMALLINT     NOT NULL,
  seed          INT UNSIGNED NOT NULL,
  game_version  VARCHAR(40)  NOT NULL,
  started_at    DATETIME(3)  NOT NULL,
  ended_at      DATETIME(3)  NULL,
  turns         INT UNSIGNED NULL,
  status        ENUM('playing','finished','abandoned','desync') NOT NULL DEFAULT 'playing',
  final_hash    VARCHAR(20)  NULL,
  KEY ix_matches_started (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS match_players (
  match_id      BIGINT UNSIGNED  NOT NULL,
  slot          TINYINT UNSIGNED NOT NULL,
  user_id       BIGINT UNSIGNED  NULL,
  display_name  VARCHAR(24)      NOT NULL,
  result        ENUM('win','lose','left') NULL,
  PRIMARY KEY (match_id, slot),
  KEY ix_match_players_user (user_id, match_id),
  CONSTRAINT fk_mp_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_user  FOREIGN KEY (user_id)  REFERENCES users (id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS match_replays (
  match_id        BIGINT UNSIGNED PRIMARY KEY,
  format_version  SMALLINT   NOT NULL,
  data            MEDIUMBLOB NOT NULL,
  CONSTRAINT fk_replay_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
