-- Apply to a new dedicated database only. No destructive operations.
CREATE TABLE IF NOT EXISTS migration_state (
 id TINYINT UNSIGNED PRIMARY KEY,
 revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
 payload JSON NOT NULL,
 updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 CHECK (id = 1)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS identities (
 uid VARCHAR(191) COLLATE utf8mb4_bin PRIMARY KEY,
 email VARCHAR(254) NOT NULL,
 password_hash VARCHAR(255) NULL,
 kind ENUM('member','staff') NOT NULL,
 active BOOLEAN NOT NULL DEFAULT FALSE,
 reset_required BOOLEAN NOT NULL DEFAULT TRUE,
 UNIQUE KEY uq_identity_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS auth_sessions (
 digest BINARY(32) PRIMARY KEY,
 uid VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 expires_at BIGINT UNSIGNED NOT NULL,
 created_at BIGINT UNSIGNED NOT NULL,
 KEY idx_session_expiry (expires_at),
 FOREIGN KEY (uid) REFERENCES identities(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS gym_entry_tokens (
 digest CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 uid VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 membership_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 expires_at BIGINT UNSIGNED NOT NULL,
 consumed_at BIGINT UNSIGNED NULL,
 KEY idx_entry_expiry (expires_at),
 FOREIGN KEY (uid) REFERENCES identities(uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS gym_entry_records (
 digest CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 uid VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 membership_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 staff_uid VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 entered_at BIGINT UNSIGNED NOT NULL,
 KEY idx_entry_date (entered_at),
 KEY idx_member_date (uid,entered_at),
 FOREIGN KEY (uid) REFERENCES identities(uid),
 FOREIGN KEY (staff_uid) REFERENCES identities(uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
