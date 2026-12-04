-- Populate from validated existing member profiles before enabling registration.
CREATE TABLE IF NOT EXISTS member_identity_keys (
 uid VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
 national_id CHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 mobile VARCHAR(13) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 membership_number VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
 UNIQUE KEY uq_member_national_id (national_id),
 UNIQUE KEY uq_member_mobile (mobile),
 UNIQUE KEY uq_member_number (membership_number),
 FOREIGN KEY (uid) REFERENCES identities(uid) ON DELETE RESTRICT
) ENGINE=InnoDB;
