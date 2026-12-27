-- SCIM 2.0: grupper och medlemskap som identitetsleverantören (t.ex. Entra ID) provisionerar
-- Run with: mysql -u <user> -p <database> < migrations/009_scim.sql

CREATE TABLE IF NOT EXISTS scim_groups (
  id char(36) NOT NULL,
  display_name varchar(255) NOT NULL,
  external_id varchar(255) NULL,
  created_at timestamp NOT NULL DEFAULT current_timestamp(),
  updated_at timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (id),
  KEY idx_scim_groups_name (display_name),
  KEY idx_scim_groups_external (external_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Groups provisioned via SCIM; names map to roles';

CREATE TABLE IF NOT EXISTS scim_group_members (
  group_id char(36) NOT NULL,
  user_id varchar(255) NOT NULL,
  PRIMARY KEY (group_id, user_id),
  KEY idx_scim_members_user (user_id),
  CONSTRAINT fk_scim_member_group FOREIGN KEY (group_id) REFERENCES scim_groups (id) ON DELETE CASCADE,
  CONSTRAINT fk_scim_member_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
