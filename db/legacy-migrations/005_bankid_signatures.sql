-- Riktig signering med BankID: signaturbevis på signaturerna och engångslänkar för arbetstagaren
-- Run with: mysql -u <user> -p <database> < migrations/005_bankid_signatures.sql

-- Arbetstagaren signerar utan konto, så user_id är tomt för arbetstagarsignaturer.
-- Signaturer från före BankID behåller signing_method = 'legacy'.
ALTER TABLE employment_case_signatures
  MODIFY user_id varchar(255) NULL COMMENT 'User who signed (manager); NULL for employee signatures',
  ADD COLUMN IF NOT EXISTS signing_method varchar(20) NOT NULL DEFAULT 'legacy' COMMENT 'legacy | bankid',
  ADD COLUMN IF NOT EXISTS signer_personal_number varchar(12) NULL COMMENT 'Personnummer from BankID',
  ADD COLUMN IF NOT EXISTS signer_name varchar(255) NULL COMMENT 'Name from BankID',
  ADD COLUMN IF NOT EXISTS document_hash char(64) NULL COMMENT 'SHA-256 of the signed case content',
  ADD COLUMN IF NOT EXISTS bankid_order_ref varchar(64) NULL,
  ADD COLUMN IF NOT EXISTS bankid_signature mediumtext NULL COMMENT 'Base64 signature XML from BankID',
  ADD COLUMN IF NOT EXISTS bankid_ocsp_response mediumtext NULL COMMENT 'Base64 OCSP response from BankID',
  -- Högst en chefs- och en arbetstagarsignatur per ärende
  ADD UNIQUE INDEX IF NOT EXISTS uq_signature_per_case_type (case_id, signature_type);

-- Engångslänkar till arbetstagaren. Själva token sparas aldrig, bara dess SHA-256.
CREATE TABLE IF NOT EXISTS case_sign_requests (
  id int(11) NOT NULL AUTO_INCREMENT,
  case_id int(11) NOT NULL,
  token_hash char(64) NOT NULL,
  personal_number varchar(12) NOT NULL COMMENT 'Only this person may sign via the link',
  document_hash char(64) NOT NULL COMMENT 'Content the manager signed; the employee must sign the same',
  expires_at timestamp NOT NULL,
  used_at timestamp NULL DEFAULT NULL,
  created_by varchar(255) NOT NULL,
  created_at timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sign_request_token (token_hash),
  KEY idx_sign_request_case (case_id),
  CONSTRAINT fk_sign_request_case FOREIGN KEY (case_id) REFERENCES employment_cases_new (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='One-time BankID signing links for employees';
