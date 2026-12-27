-- Signering: chefens personnummer (synkas från LDAP/SCIM) och en andra chef per ärende som får
-- signera om den utsedda chefen inte kan. Plus logg över uppslag i folkbokföringen (Navet).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS personal_number varchar(12) NULL COMMENT '12 siffror; krävs för BankID-signering som chef',
  ADD INDEX IF NOT EXISTS idx_users_personal_number (personal_number);

ALTER TABLE employment_cases_new
  ADD COLUMN IF NOT EXISTS second_manager_user_id varchar(255) NULL COMMENT 'Får signera i stället för den utsedda chefen',
  ADD COLUMN IF NOT EXISTS second_manager_set_by varchar(255) NULL,
  ADD COLUMN IF NOT EXISTS second_manager_set_at timestamp NULL,
  ADD CONSTRAINT fk_cases_second_manager FOREIGN KEY IF NOT EXISTS (second_manager_user_id) REFERENCES users (id) ON DELETE SET NULL;

-- Vem som slog upp vem, när och med vilket resultat (personuppgiftsansvarets loggkrav)
CREATE TABLE IF NOT EXISTS person_lookup_log (
  id bigint NOT NULL AUTO_INCREMENT,
  user_id varchar(255) NOT NULL,
  personal_number varchar(12) NOT NULL,
  outcome varchar(30) NOT NULL COMMENT 'found, not_found, protected, deregistered, error',
  correlation_id varchar(36) NOT NULL,
  created_at timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (id),
  KEY idx_person_lookup_user (user_id, created_at),
  KEY idx_person_lookup_pnr (personal_number, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
