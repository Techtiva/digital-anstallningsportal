-- Systeminställningar som konfigureras i GUI (inloggning, katalog, e-post, loggning)
-- Run with: mysql -u <user> -p <database> < migrations/007_system_settings.sql

-- En rad per område med inställningarna som JSON. Hemligheter i värdet är krypterade
-- (AES-256-GCM, nyckel från SETTINGS_ENCRYPTION_KEY) och lämnar aldrig servern okrypterade.
CREATE TABLE IF NOT EXISTS system_settings (
  name varchar(64) NOT NULL,
  value mediumtext NOT NULL COMMENT 'JSON; secrets encrypted',
  updated_by varchar(255) NULL,
  updated_at timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='System settings edited in the admin GUI';
