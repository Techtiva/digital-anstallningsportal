-- Livscykelhantering av konton (LDAP-synk / SCIM) och rolltilldelning från grupper
-- Run with: mysql -u <user> -p <database> < migrations/008_user_lifecycle.sql

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS source varchar(20) NOT NULL DEFAULT 'idp' COMMENT 'idp | ldap | scim: what created/maintains the account',
  ADD COLUMN IF NOT EXISTS external_id varchar(255) NULL COMMENT 'LDAP objectGUID/entryUUID or SCIM externalId',
  ADD COLUMN IF NOT EXISTS ldap_dn varchar(1024) NULL,
  ADD COLUMN IF NOT EXISTS disabled tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Disabled accounts cannot sign in',
  ADD COLUMN IF NOT EXISTS disabled_by_sync tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Disabled by LDAP/SCIM; re-enabled when the user returns',
  ADD COLUMN IF NOT EXISTS missing_since timestamp NULL DEFAULT NULL COMMENT 'Synced account no longer found in the directory',
  ADD COLUMN IF NOT EXISTS role_source varchar(20) NOT NULL DEFAULT 'groups' COMMENT 'groups: role follows group mapping; manual: set by an admin',
  ADD INDEX IF NOT EXISTS idx_users_external_id (external_id);

-- Befintliga konton har fått sin roll manuellt; behåll den tills en admin väljer att låta grupper styra
UPDATE users SET role_source = 'manual' WHERE created_at < NOW();
