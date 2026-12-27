-- Telefonnummer på användare (chefer/rekryterare), synkat från LDAP eller Entra (Microsoft Graph).
-- Ansvarskoder kan nu också ha källan 'entra' (responsibility_codes.source är varchar).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone varchar(50) NULL COMMENT 'Synkas från LDAP eller Entra enligt Systeminställningar > Telefonnummer';
