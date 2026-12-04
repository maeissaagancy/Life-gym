CREATE TABLE IF NOT EXISTS auth_challenges (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 uid VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
 purpose ENUM('staff_mfa','password_reset','email_verify') NOT NULL,
 code_digest BINARY(32) NOT NULL,
 expires_at BIGINT NOT NULL,
 attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
 consumed_at BIGINT NULL,
 created_at BIGINT NOT NULL,
 INDEX idx_challenge_owner (uid,purpose,created_at),
 INDEX idx_challenge_expiry (expires_at),
 FOREIGN KEY (uid) REFERENCES identities(uid) ON DELETE CASCADE
) ENGINE=InnoDB;
