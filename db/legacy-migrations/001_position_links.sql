-- Migration: Koppla titlar till ansvarskoder, anställningsformer och regelverk
-- Kör detta skript manuellt i databasen

-- Koppla titlar till ansvarskoder (vilka enheter/sektorer kan använda titeln)
CREATE TABLE IF NOT EXISTS position_responsibility_codes (
  position_id INT NOT NULL,
  responsibility_code_id INT NOT NULL,
  created_at DATETIME DEFAULT NOW(),
  PRIMARY KEY (position_id, responsibility_code_id),
  CONSTRAINT fk_prc_position FOREIGN KEY (position_id)
    REFERENCES positions(id) ON DELETE CASCADE,
  CONSTRAINT fk_prc_respcode FOREIGN KEY (responsibility_code_id)
    REFERENCES responsibility_codes(id) ON DELETE CASCADE
);

-- Koppla titlar till tillåtna anställningsformer
CREATE TABLE IF NOT EXISTS position_employment_types (
  position_id INT NOT NULL,
  employment_type_id INT NOT NULL,
  created_at DATETIME DEFAULT NOW(),
  PRIMARY KEY (position_id, employment_type_id),
  CONSTRAINT fk_pet_position FOREIGN KEY (position_id)
    REFERENCES positions(id) ON DELETE CASCADE,
  CONSTRAINT fk_pet_emptype FOREIGN KEY (employment_type_id)
    REFERENCES case_employment_forms(id) ON DELETE CASCADE
);

-- Koppla titlar till tillåtna regelverk
CREATE TABLE IF NOT EXISTS position_regulations (
  position_id INT NOT NULL,
  regulation_id INT NOT NULL,
  created_at DATETIME DEFAULT NOW(),
  PRIMARY KEY (position_id, regulation_id),
  CONSTRAINT fk_preg_position FOREIGN KEY (position_id)
    REFERENCES positions(id) ON DELETE CASCADE,
  CONSTRAINT fk_preg_reg FOREIGN KEY (regulation_id)
    REFERENCES regulations(id) ON DELETE CASCADE
);
