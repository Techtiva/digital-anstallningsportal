-- Baslinje: hela databasschemat som det såg ut när Flyway infördes (inkl. de tidigare
-- migreringarna 001-009). Körs bara mot en tom databas; en befintlig databas baslinjeras på V2.
-- Tabellerna kommer i bokstavsordning och refererar till varandra, därav FOREIGN_KEY_CHECKS.

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `accounting_rows` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `responsibility_code` varchar(20) DEFAULT NULL COMMENT 'Ansvar',
  `operation` varchar(20) DEFAULT NULL COMMENT 'Verksamhet',
  `activity` varchar(20) DEFAULT NULL COMMENT 'Aktivitet',
  `project` varchar(20) DEFAULT NULL COMMENT 'Projekt',
  `object` varchar(20) DEFAULT NULL COMMENT 'Objekt',
  `counterpart` varchar(20) DEFAULT NULL COMMENT 'Motpart',
  `percentage` decimal(5,2) DEFAULT 100.00,
  `valid_from` date DEFAULT NULL,
  `valid_to` date DEFAULT NULL,
  `description` text DEFAULT NULL,
  `sort_order` int(11) DEFAULT 0,
  `created_by` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `created_by` (`created_by`),
  KEY `idx_accounting_rows_case_order` (`case_id`,`sort_order`),
  KEY `idx_accounting_rows_case` (`case_id`),
  CONSTRAINT `accounting_rows_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE,
  CONSTRAINT `accounting_rows_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `case_delegations` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `delegated_by` varchar(255) NOT NULL,
  `delegated_to` varchar(255) NOT NULL,
  `message` text DEFAULT NULL,
  `delegated_at` timestamp NULL DEFAULT current_timestamp(),
  `revoked_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_case_delegations_case` (`case_id`),
  KEY `idx_case_delegations_to` (`delegated_to`),
  KEY `idx_case_delegations_by` (`delegated_by`),
  CONSTRAINT `case_delegations_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE,
  CONSTRAINT `case_delegations_ibfk_2` FOREIGN KEY (`delegated_by`) REFERENCES `users` (`id`),
  CONSTRAINT `case_delegations_ibfk_3` FOREIGN KEY (`delegated_to`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `case_employment_forms` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_employment_forms_code` (`code`),
  KEY `idx_employment_forms_active` (`active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `case_history` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `action` varchar(50) NOT NULL,
  `old_value` text DEFAULT NULL,
  `new_value` text DEFAULT NULL,
  `field_name` varchar(100) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_case_history_case_date` (`case_id`,`created_at` DESC),
  KEY `idx_case_history_user` (`user_id`),
  CONSTRAINT `case_history_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE,
  CONSTRAINT `case_history_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `case_sign_requests` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `personal_number` varchar(12) NOT NULL COMMENT 'Only this person may sign via the link',
  `document_hash` char(64) NOT NULL COMMENT 'Content the manager signed; the employee must sign the same',
  `expires_at` timestamp NOT NULL,
  `used_at` timestamp NULL DEFAULT NULL,
  `created_by` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sign_request_token` (`token_hash`),
  KEY `idx_sign_request_case` (`case_id`),
  CONSTRAINT `fk_sign_request_case` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='One-time BankID signing links for employees';
CREATE TABLE `case_statuses` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `color` varchar(20) DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_case_statuses_code` (`code`),
  KEY `idx_case_statuses_active` (`active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `collective_agreements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_collective_agreements_code` (`code`),
  KEY `idx_collective_agreements_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employee_register_extracts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` int(11) DEFAULT NULL,
  `extract_type_id` int(11) DEFAULT NULL,
  `issued_date` date NOT NULL,
  `valid_until` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_by` varchar(255) NOT NULL DEFAULT '',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `employment_detail_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `created_by` (`created_by`),
  KEY `idx_employee_extracts_employee` (`employee_id`),
  KEY `idx_employee_extracts_type` (`extract_type_id`),
  CONSTRAINT `employee_register_extracts_ibfk_1` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`) ON DELETE CASCADE,
  CONSTRAINT `employee_register_extracts_ibfk_2` FOREIGN KEY (`extract_type_id`) REFERENCES `register_extract_types` (`id`),
  CONSTRAINT `employee_register_extracts_ibfk_3` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employees` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `personal_number` varchar(13) NOT NULL,
  `first_name` varchar(100) NOT NULL,
  `last_name` varchar(100) NOT NULL,
  `address` varchar(255) DEFAULT NULL,
  `postal_code` varchar(10) DEFAULT NULL,
  `city` varchar(100) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `created_by` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_number` (`personal_number`),
  KEY `created_by` (`created_by`),
  KEY `idx_employees_personal_number` (`personal_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_case_signatures` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL COMMENT 'Foreign key to employment_cases_new',
  `user_id` varchar(255) DEFAULT NULL COMMENT 'User who signed (manager); NULL for employee signatures',
  `signature_type` enum('manager','employee') NOT NULL COMMENT 'Type of signature',
  `signed_at` timestamp NOT NULL DEFAULT current_timestamp() COMMENT 'When the signature was made',
  `ip_address` varchar(45) DEFAULT NULL COMMENT 'IP address of signer',
  `user_agent` text DEFAULT NULL COMMENT 'Browser user agent',
  `signing_method` varchar(20) NOT NULL DEFAULT 'legacy' COMMENT 'legacy | bankid',
  `signer_personal_number` varchar(12) DEFAULT NULL COMMENT 'Personnummer from BankID',
  `signer_name` varchar(255) DEFAULT NULL COMMENT 'Name from BankID',
  `document_hash` char(64) DEFAULT NULL COMMENT 'SHA-256 of the signed case content',
  `bankid_order_ref` varchar(64) DEFAULT NULL,
  `bankid_signature` mediumtext DEFAULT NULL COMMENT 'Base64 signature XML from BankID',
  `bankid_ocsp_response` mediumtext DEFAULT NULL COMMENT 'Base64 OCSP response from BankID',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_signature_per_case_type` (`case_id`,`signature_type`),
  UNIQUE KEY `unique_signature_per_case_user_type` (`case_id`,`user_id`,`signature_type`),
  KEY `case_id` (`case_id`),
  KEY `user_id` (`user_id`),
  KEY `signature_type` (`signature_type`),
  KEY `signed_at` (`signed_at`),
  CONSTRAINT `employment_case_signatures_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE,
  CONSTRAINT `employment_case_signatures_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Employment case signatures for contract approval';
CREATE TABLE `employment_cases_new` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_number` varchar(50) DEFAULT NULL,
  `status_id` int(11) NOT NULL,
  `created_by` varchar(255) NOT NULL,
  `owner` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `case_number` (`case_number`),
  KEY `idx_cases_case_number` (`case_number`),
  KEY `idx_cases_status` (`status_id`),
  KEY `idx_cases_created_by_status` (`created_by`,`status_id`,`created_at` DESC),
  KEY `idx_cases_owner_status` (`owner`,`status_id`),
  KEY `idx_cases_created_at` (`created_at` DESC),
  CONSTRAINT `employment_cases_new_ibfk_1` FOREIGN KEY (`status_id`) REFERENCES `case_statuses` (`id`),
  CONSTRAINT `employment_cases_new_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `employment_cases_new_ibfk_3` FOREIGN KEY (`owner`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_details` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `employee_id` int(11) DEFAULT NULL,
  `position_id` int(11) DEFAULT NULL,
  `organizational_unit` varchar(255) DEFAULT NULL,
  `manager_user_id` varchar(255) DEFAULT NULL,
  `workplace` varchar(255) DEFAULT NULL,
  `employment_type_id` int(11) DEFAULT NULL,
  `temporary_employment_type_id` int(11) DEFAULT NULL,
  `employment_date` date DEFAULT NULL,
  `last_employment_day` date DEFAULT NULL,
  `working_hours` decimal(5,2) DEFAULT NULL,
  `fulltime_standard_id` int(11) DEFAULT NULL,
  `salary` decimal(10,2) DEFAULT NULL,
  `salary_type_id` int(11) DEFAULT NULL,
  `leave_salary_option_id` int(11) DEFAULT NULL,
  `collective_agreement_id` int(11) DEFAULT NULL,
  `regulation_id` int(11) DEFAULT NULL,
  `secondary_occupation` tinyint(1) DEFAULT 0,
  `secondary_occupation_description` text DEFAULT NULL,
  `repeated_temporary_employment` tinyint(1) DEFAULT 0,
  `criminal_record_required` tinyint(1) DEFAULT 0,
  `criminal_record_valid_until` date DEFAULT NULL,
  `overtime_exemption` tinyint(1) DEFAULT 0,
  `work_time_type_code` varchar(50) DEFAULT NULL,
  `recruitment_path` varchar(50) DEFAULT NULL,
  `part_time_application` tinyint(1) DEFAULT 0,
  `adjustment_due_to_sickness_benefit` tinyint(1) DEFAULT 0,
  `employment_percentage` decimal(5,2) DEFAULT NULL COMMENT 'Sysselsättningsgrad i procent',
  `created_by` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `responsibility_code` varchar(7) DEFAULT '',
  `hourly_salary` decimal(10,2) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `manager_user_id` (`manager_user_id`),
  KEY `employment_type_id` (`employment_type_id`),
  KEY `temporary_employment_type_id` (`temporary_employment_type_id`),
  KEY `fulltime_standard_id` (`fulltime_standard_id`),
  KEY `salary_type_id` (`salary_type_id`),
  KEY `leave_salary_option_id` (`leave_salary_option_id`),
  KEY `collective_agreement_id` (`collective_agreement_id`),
  KEY `regulation_id` (`regulation_id`),
  KEY `created_by` (`created_by`),
  KEY `idx_employment_details_case` (`case_id`),
  KEY `idx_employment_details_employee` (`employee_id`),
  KEY `idx_employment_details_position` (`position_id`),
  KEY `idx_work_time_type` (`work_time_type_code`),
  CONSTRAINT `employment_details_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE,
  CONSTRAINT `employment_details_ibfk_10` FOREIGN KEY (`collective_agreement_id`) REFERENCES `collective_agreements` (`id`),
  CONSTRAINT `employment_details_ibfk_11` FOREIGN KEY (`regulation_id`) REFERENCES `regulations` (`id`),
  CONSTRAINT `employment_details_ibfk_15` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `employment_details_ibfk_2` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`),
  CONSTRAINT `employment_details_ibfk_3` FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`),
  CONSTRAINT `employment_details_ibfk_4` FOREIGN KEY (`manager_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `employment_details_ibfk_6` FOREIGN KEY (`temporary_employment_type_id`) REFERENCES `temporary_employment_types` (`id`),
  CONSTRAINT `employment_details_ibfk_7` FOREIGN KEY (`fulltime_standard_id`) REFERENCES `fulltime_standards` (`id`),
  CONSTRAINT `employment_details_ibfk_9` FOREIGN KEY (`leave_salary_option_id`) REFERENCES `leave_salary_options` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_drafts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` varchar(255) NOT NULL,
  `draft_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`draft_data`)),
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`),
  KEY `idx_employment_drafts_user_updated` (`user_id`,`updated_at` DESC),
  CONSTRAINT `employment_drafts_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_type_collective_agreements` (
  `employment_type_id` int(11) NOT NULL,
  `collective_agreement_id` int(11) NOT NULL,
  PRIMARY KEY (`employment_type_id`,`collective_agreement_id`),
  KEY `fk_etca_ca` (`collective_agreement_id`),
  CONSTRAINT `fk_etca_ca` FOREIGN KEY (`collective_agreement_id`) REFERENCES `collective_agreements` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_etca_et` FOREIGN KEY (`employment_type_id`) REFERENCES `case_employment_forms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_type_leave_salary_options` (
  `employment_type_id` int(11) NOT NULL,
  `leave_salary_option_id` int(11) NOT NULL,
  PRIMARY KEY (`employment_type_id`,`leave_salary_option_id`),
  KEY `fk_etlso_lso` (`leave_salary_option_id`),
  CONSTRAINT `fk_etlso_et` FOREIGN KEY (`employment_type_id`) REFERENCES `case_employment_forms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_etlso_lso` FOREIGN KEY (`leave_salary_option_id`) REFERENCES `leave_salary_options` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `employment_type_salary_types` (
  `employment_type_id` int(11) NOT NULL,
  `salary_type_id` int(11) NOT NULL,
  PRIMARY KEY (`employment_type_id`,`salary_type_id`),
  KEY `fk_etst_st` (`salary_type_id`),
  CONSTRAINT `fk_etst_et` FOREIGN KEY (`employment_type_id`) REFERENCES `case_employment_forms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_etst_st` FOREIGN KEY (`salary_type_id`) REFERENCES `salary_types` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `faq` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `question` varchar(255) NOT NULL,
  `answer` text NOT NULL,
  `display_order` int(11) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_display_order` (`display_order`),
  KEY `idx_is_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `fulltime_standards` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `hours_per_week` decimal(5,2) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_fulltime_standards_code` (`code`),
  KEY `idx_fulltime_standards_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `leave_salary_options` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_leave_salary_options_code` (`code`),
  KEY `idx_leave_salary_options_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `notifications` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` varchar(255) NOT NULL,
  `case_id` int(11) DEFAULT NULL,
  `type` enum('CASE_CREATED','CASE_UPDATED','CASE_SIGNED','CASE_DELETED','CASE_CREATED_BY_ADMIN','CASE_ASSIGNED','CASE_COMMENT_ADDED','CASE_STATUS_CHANGED') NOT NULL,
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `read_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_case_id` (`case_id`),
  KEY `idx_is_read` (`is_read`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notifications_ibfk_2` FOREIGN KEY (`case_id`) REFERENCES `employment_cases_new` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `position_employment_types` (
  `position_id` int(11) NOT NULL,
  `employment_type_id` int(11) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`position_id`,`employment_type_id`),
  KEY `fk_pet_emptype` (`employment_type_id`),
  CONSTRAINT `fk_pet_emptype` FOREIGN KEY (`employment_type_id`) REFERENCES `case_employment_forms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pet_position` FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `position_regulations` (
  `position_id` int(11) NOT NULL,
  `regulation_id` int(11) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`position_id`,`regulation_id`),
  KEY `fk_preg_reg` (`regulation_id`),
  CONSTRAINT `fk_preg_position` FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_preg_reg` FOREIGN KEY (`regulation_id`) REFERENCES `regulations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `position_responsibility_codes` (
  `position_id` int(11) NOT NULL,
  `responsibility_code_id` int(11) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`position_id`,`responsibility_code_id`),
  KEY `fk_prc_respcode` (`responsibility_code_id`),
  CONSTRAINT `fk_prc_position` FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_prc_respcode` FOREIGN KEY (`responsibility_code_id`) REFERENCES `responsibility_codes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `positions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `position_code` varchar(50) DEFAULT NULL,
  `aid_code` varchar(50) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `qualifications` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_positions_active_name` (`active`,`name`),
  KEY `idx_positions_position_code` (`position_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `register_extract_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_register_extract_types_code` (`code`),
  KEY `idx_register_extract_types_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `regulation_fulltime_standards` (
  `regulation_id` int(11) NOT NULL,
  `fulltime_standard_id` int(11) NOT NULL,
  PRIMARY KEY (`regulation_id`,`fulltime_standard_id`),
  KEY `fk_rfs_fts` (`fulltime_standard_id`),
  CONSTRAINT `fk_rfs_fts` FOREIGN KEY (`fulltime_standard_id`) REFERENCES `fulltime_standards` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rfs_reg` FOREIGN KEY (`regulation_id`) REFERENCES `regulations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `regulations` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_regulations_code` (`code`),
  KEY `idx_regulations_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `responsibility_codes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` varchar(255) NOT NULL,
  `code` varchar(50) NOT NULL,
  `name` varchar(255) NOT NULL,
  `responsibility_code` varchar(20) NOT NULL COMMENT 'Ansvar',
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_responsibility_codes_user_active` (`user_id`,`active`,`code`),
  KEY `idx_responsibility_codes_code_active` (`code`,`active`),
  CONSTRAINT `responsibility_codes_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `roles` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `idp_groups` text DEFAULT NULL COMMENT 'Groups (names, DNs or object IDs) separated by ;',
  `priority` int(11) NOT NULL DEFAULT 0 COMMENT 'Highest wins when several roles match',
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  KEY `idx_roles_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `salary_supplement_notes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_salary_supplement_notes_code` (`code`),
  KEY `idx_salary_supplement_notes_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `salary_supplements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employment_detail_id` int(11) NOT NULL,
  `supplement_note_code` varchar(50) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `valid_from` date NOT NULL,
  `valid_until` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_salary_supplements_employment` (`employment_detail_id`),
  KEY `idx_salary_supplements_note` (`supplement_note_code`),
  CONSTRAINT `salary_supplements_ibfk_1` FOREIGN KEY (`employment_detail_id`) REFERENCES `employment_details` (`id`) ON DELETE CASCADE,
  CONSTRAINT `salary_supplements_ibfk_2` FOREIGN KEY (`supplement_note_code`) REFERENCES `salary_supplement_notes` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `salary_type_regulations` (
  `salary_type_id` int(11) NOT NULL,
  `regulation_id` int(11) NOT NULL,
  PRIMARY KEY (`salary_type_id`,`regulation_id`),
  KEY `fk_str_reg` (`regulation_id`),
  CONSTRAINT `fk_str_reg` FOREIGN KEY (`regulation_id`) REFERENCES `regulations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_str_st` FOREIGN KEY (`salary_type_id`) REFERENCES `salary_types` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `salary_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_salary_types_code` (`code`),
  KEY `idx_salary_types_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `scim_group_members` (
  `group_id` char(36) NOT NULL,
  `user_id` varchar(255) NOT NULL,
  PRIMARY KEY (`group_id`,`user_id`),
  KEY `idx_scim_members_user` (`user_id`),
  CONSTRAINT `fk_scim_member_group` FOREIGN KEY (`group_id`) REFERENCES `scim_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_scim_member_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `scim_groups` (
  `id` char(36) NOT NULL,
  `display_name` varchar(255) NOT NULL,
  `external_id` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_scim_groups_name` (`display_name`),
  KEY `idx_scim_groups_external` (`external_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Groups provisioned via SCIM; names map to roles';
CREATE TABLE `system_settings` (
  `name` varchar(64) NOT NULL,
  `value` mediumtext NOT NULL COMMENT 'JSON; secrets encrypted',
  `updated_by` varchar(255) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='System settings edited in the admin GUI';
CREATE TABLE `temporary_employment_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_temp_employment_types_code` (`code`),
  KEY `idx_temp_employment_types_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `user_settings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` varchar(255) NOT NULL,
  `notifications_system` tinyint(1) DEFAULT 1,
  `notifications_email` tinyint(1) DEFAULT 1,
  `notifications_sms` tinyint(1) DEFAULT 0,
  `notification_email` varchar(255) DEFAULT NULL,
  `notification_phone` varchar(20) DEFAULT NULL,
  `language` varchar(10) DEFAULT 'sv',
  `theme` varchar(20) DEFAULT 'light',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`),
  KEY `idx_user_settings_user_id` (`user_id`),
  CONSTRAINT `user_settings_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `users` (
  `id` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `azure_id` varchar(255) DEFAULT NULL,
  `role_id` int(11) NOT NULL,
  `image` varchar(500) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `source` varchar(20) NOT NULL DEFAULT 'idp' COMMENT 'idp | ldap | scim: what created/maintains the account',
  `external_id` varchar(255) DEFAULT NULL COMMENT 'LDAP objectGUID/entryUUID or SCIM externalId',
  `ldap_dn` varchar(1024) DEFAULT NULL,
  `disabled` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Disabled accounts cannot sign in',
  `disabled_by_sync` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Disabled by LDAP/SCIM; re-enabled when the user returns',
  `missing_since` timestamp NULL DEFAULT NULL COMMENT 'Synced account no longer found in the directory',
  `role_source` varchar(20) NOT NULL DEFAULT 'groups' COMMENT 'groups: role follows group mapping; manual: set by an admin',
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `azure_id` (`azure_id`),
  KEY `idx_users_email` (`email`),
  KEY `idx_users_azure_id` (`azure_id`),
  KEY `idx_users_role_id` (`role_id`),
  KEY `idx_users_external_id` (`external_id`),
  CONSTRAINT `users_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `work_time_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_work_time_types_code` (`code`),
  KEY `idx_work_time_types_active_name` (`active`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
