-- Lokala konton (användarnamn = e-post, lösenord): installationsguidens första admin och,
-- i testläge, testanvändare. I produktion är lokal inloggning avstängd.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash varchar(255) NULL COMMENT 'scrypt; NULL = no local sign-in';
