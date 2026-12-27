-- Migration: Koppla anställningsformer, löneformer och regelverk i kaskad
-- Kör detta skript manuellt i databasen

-- Anställningsform → Löneform
CREATE TABLE IF NOT EXISTS employment_type_salary_types (
  employment_type_id INT NOT NULL,
  salary_type_id INT NOT NULL,
  PRIMARY KEY (employment_type_id, salary_type_id),
  CONSTRAINT fk_etst_et FOREIGN KEY (employment_type_id)
    REFERENCES case_employment_forms(id) ON DELETE CASCADE,
  CONSTRAINT fk_etst_st FOREIGN KEY (salary_type_id)
    REFERENCES salary_types(id) ON DELETE CASCADE
);

-- Anställningsform → Ferie/uppehålls-/semesterlön
CREATE TABLE IF NOT EXISTS employment_type_leave_salary_options (
  employment_type_id INT NOT NULL,
  leave_salary_option_id INT NOT NULL,
  PRIMARY KEY (employment_type_id, leave_salary_option_id),
  CONSTRAINT fk_etlso_et FOREIGN KEY (employment_type_id)
    REFERENCES case_employment_forms(id) ON DELETE CASCADE,
  CONSTRAINT fk_etlso_lso FOREIGN KEY (leave_salary_option_id)
    REFERENCES leave_salary_options(id) ON DELETE CASCADE
);

-- Anställningsform → Kollektivavtal
CREATE TABLE IF NOT EXISTS employment_type_collective_agreements (
  employment_type_id INT NOT NULL,
  collective_agreement_id INT NOT NULL,
  PRIMARY KEY (employment_type_id, collective_agreement_id),
  CONSTRAINT fk_etca_et FOREIGN KEY (employment_type_id)
    REFERENCES case_employment_forms(id) ON DELETE CASCADE,
  CONSTRAINT fk_etca_ca FOREIGN KEY (collective_agreement_id)
    REFERENCES collective_agreements(id) ON DELETE CASCADE
);

-- Löneform → Regelverk
CREATE TABLE IF NOT EXISTS salary_type_regulations (
  salary_type_id INT NOT NULL,
  regulation_id INT NOT NULL,
  PRIMARY KEY (salary_type_id, regulation_id),
  CONSTRAINT fk_str_st FOREIGN KEY (salary_type_id)
    REFERENCES salary_types(id) ON DELETE CASCADE,
  CONSTRAINT fk_str_reg FOREIGN KEY (regulation_id)
    REFERENCES regulations(id) ON DELETE CASCADE
);

-- Regelverk → Heltidsmått
CREATE TABLE IF NOT EXISTS regulation_fulltime_standards (
  regulation_id INT NOT NULL,
  fulltime_standard_id INT NOT NULL,
  PRIMARY KEY (regulation_id, fulltime_standard_id),
  CONSTRAINT fk_rfs_reg FOREIGN KEY (regulation_id)
    REFERENCES regulations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rfs_fts FOREIGN KEY (fulltime_standard_id)
    REFERENCES fulltime_standards(id) ON DELETE CASCADE
);
