-- Anställningsmallar: en användare sparar valda delar av ett ärende (t.ex. sin senaste anställning)
-- och fyller i ett nytt ärende från mallen, t.ex. vid återanställning. Mallarna är personliga.

CREATE TABLE IF NOT EXISTS employment_templates (
  id int(11) NOT NULL AUTO_INCREMENT,
  user_id varchar(255) NOT NULL,
  name varchar(100) NOT NULL,
  description varchar(500) DEFAULT NULL,
  groups_included varchar(255) NOT NULL COMMENT 'Kommaseparerade fältgrupper, se lib/templates/fields.ts',
  form_data longtext NOT NULL COMMENT 'JSON: de valda delarna av formulärdatan',
  source_case_id int(11) DEFAULT NULL,
  created_at timestamp NOT NULL DEFAULT current_timestamp(),
  updated_at timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (id),
  KEY idx_employment_templates_user (user_id, name),
  CONSTRAINT fk_employment_templates_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_employment_templates_case FOREIGN KEY (source_case_id) REFERENCES employment_cases_new (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
