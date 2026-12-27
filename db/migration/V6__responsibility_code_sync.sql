-- Ansvarskoder kan synkas per chef från LDAP (attribut på användaren) eller hämtas från ett API.
-- source: manual (inlagd för hand/testdata), ldap eller api. Synkade koder som försvinner i källan
-- inaktiveras i stället för att tas bort, så att kopplingar till befattningar och historik finns kvar.

ALTER TABLE responsibility_codes
  ADD COLUMN IF NOT EXISTS source varchar(10) NOT NULL DEFAULT 'manual' COMMENT 'manual, ldap eller api',
  ADD INDEX IF NOT EXISTS idx_responsibility_codes_user_code (user_id, responsibility_code);
