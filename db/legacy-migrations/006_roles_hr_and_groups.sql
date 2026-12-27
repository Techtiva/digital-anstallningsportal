-- Rollen HR och gruppmappning för automatisk rolltilldelning
-- Run with: mysql -u <user> -p <database> < migrations/006_roles_hr_and_groups.sql

-- idp_groups: katalog-/IdP-grupper (namn, DN eller objekt-id), separerade med ';'.
-- priority: om en användare matchar flera roller vinner den med högst prioritet.
ALTER TABLE roles
  ADD COLUMN IF NOT EXISTS idp_groups text NULL COMMENT 'Groups (names, DNs or object IDs) separated by ;',
  ADD COLUMN IF NOT EXISTS priority int NOT NULL DEFAULT 0 COMMENT 'Highest wins when several roles match';

INSERT INTO roles (name, description)
SELECT 'HR', 'Personalavdelning med full behörighet utom systeminställningar'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'HR');

UPDATE roles SET priority = CASE name
  WHEN 'SystemAdmin' THEN 50
  WHEN 'HR' THEN 40
  WHEN 'Chef' THEN 30
  WHEN 'Administrator' THEN 20
  WHEN 'Medarbetare' THEN 10
  ELSE priority
END;
