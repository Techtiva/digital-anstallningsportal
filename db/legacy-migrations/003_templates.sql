-- Templates table for persistent storage of employment templates
CREATE TABLE IF NOT EXISTS templates (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  user_id     VARCHAR(36)  NULL,
  name        VARCHAR(200) NOT NULL,
  description TEXT         NULL,
  category    VARCHAR(50)  NOT NULL DEFAULT 'tillsvidare',
  form_data   JSON         NOT NULL,
  is_system   TINYINT(1)   NOT NULL DEFAULT 0,
  is_default  TINYINT(1)   NOT NULL DEFAULT 0,
  created_by  VARCHAR(200) NOT NULL DEFAULT 'System',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_templates_user_id (user_id),
  INDEX idx_templates_is_system (is_system),
  INDEX idx_templates_category (category)
);

-- Seed system templates
INSERT IGNORE INTO templates (id, name, description, category, form_data, is_system, is_default, created_by)
VALUES
  (
    'tpl-001',
    'Undersköterska - Tillsvidareanställning',
    'Standardmall för tillsvidareanställning av undersköterska inom äldreomsorg',
    'tillsvidare',
    JSON_OBJECT(
      'recruiter', JSON_OBJECT('responsibilityCode', '52410'),
      'employee', JSON_OBJECT('recruitmentPath', 'Extern'),
      'employmentDetails', JSON_OBJECT(
        'jobTitle', 'Undersköterska',
        'employmentType', '1',
        'startDate', '',
        'requiresCriminalRecord', false,
        'collectiveAgreement', '1',
        'salaryType', '1',
        'regulations', '1',
        'fullTimeStandard', '1',
        'employmentLevel', 100
      ),
      'salaryInfo', JSON_OBJECT(
        'monthlySalary', 29500,
        'sections', JSON_ARRAY(
          JSON_OBJECT(
            'percentage', 100,
            'responsibilityCode', '52410',
            'operation', '5200',
            'activity', '7010',
            'project', '',
            'object', ''
          )
        )
      )
    ),
    1, 1, 'System'
  ),
  (
    'tpl-002',
    'Lärare - Vikariat',
    'Mall för vikariat som lärare i grundskolan med ferielön',
    'vikariat',
    JSON_OBJECT(
      'recruiter', JSON_OBJECT('responsibilityCode', '41200'),
      'employee', JSON_OBJECT('recruitmentPath', 'Extern'),
      'employmentDetails', JSON_OBJECT(
        'jobTitle', 'Lärare',
        'employmentType', '2',
        'limitedEmploymentType', 'Vikariat',
        'startDate', '',
        'endDate', '',
        'requiresCriminalRecord', true,
        'collectiveAgreement', '1',
        'salaryType', '1',
        'regulations', '1',
        'fullTimeStandard', '1',
        'employmentLevel', 100,
        'holidayType', 'Ferielön'
      ),
      'salaryInfo', JSON_OBJECT(
        'monthlySalary', 35200,
        'sections', JSON_ARRAY(
          JSON_OBJECT(
            'percentage', 100,
            'responsibilityCode', '41200',
            'operation', '4100',
            'activity', '3210',
            'project', '',
            'object', ''
          )
        )
      )
    ),
    1, 1, 'System'
  ),
  (
    'tpl-004',
    'IT-specialist - Tillsvidareanställning',
    'Mall för tillsvidareanställning av IT-specialist, heltid',
    'tillsvidare',
    JSON_OBJECT(
      'recruiter', JSON_OBJECT('responsibilityCode', '1300'),
      'employee', JSON_OBJECT('recruitmentPath', 'Extern'),
      'employmentDetails', JSON_OBJECT(
        'jobTitle', 'IT-specialist',
        'employmentType', '1',
        'startDate', '',
        'requiresCriminalRecord', false,
        'collectiveAgreement', '1',
        'salaryType', '1',
        'regulations', '1',
        'fullTimeStandard', '1',
        'employmentLevel', 100
      ),
      'salaryInfo', JSON_OBJECT(
        'monthlySalary', 42000,
        'sections', JSON_ARRAY(
          JSON_OBJECT(
            'percentage', 100,
            'responsibilityCode', '1300',
            'operation', '1300',
            'activity', '5010',
            'project', '',
            'object', ''
          )
        )
      )
    ),
    1, 1, 'System'
  );
