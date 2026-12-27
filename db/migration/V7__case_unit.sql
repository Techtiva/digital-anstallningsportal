-- Ärendets enhet sparas nu på ärendet (employment_details.organizational_unit) som "kod - namn",
-- t.ex. "1000 - Kommunledning", i stället för att slås upp från ansvarskoderna vid varje visning.

-- Ärenden med signaturer: exakt det som visades när de signerades (bara enhetens namn), så att
-- det signerade dokumentet (och dess hash) inte ändras
UPDATE employment_details ed
SET ed.organizational_unit = COALESCE(
  (SELECT rc.name FROM responsibility_codes rc WHERE rc.responsibility_code = ed.responsibility_code LIMIT 1),
  ''
)
WHERE ed.organizational_unit IS NULL
  AND ed.responsibility_code IS NOT NULL
  AND EXISTS (SELECT 1 FROM employment_case_signatures s WHERE s.case_id = ed.case_id);

-- Övriga: "kod - namn", i första hand från ärendeskaparens (chefens) egen ansvarskod
UPDATE employment_details ed
JOIN employment_cases_new ec ON ec.id = ed.case_id
SET ed.organizational_unit = (
  SELECT CASE WHEN rc.name = ed.responsibility_code THEN ed.responsibility_code
              ELSE CONCAT(ed.responsibility_code, ' - ', rc.name) END
  FROM responsibility_codes rc
  WHERE rc.responsibility_code = ed.responsibility_code
  ORDER BY (rc.user_id = ec.created_by) DESC, rc.active DESC, rc.id
  LIMIT 1
)
WHERE ed.organizational_unit IS NULL
  AND ed.responsibility_code IS NOT NULL
  AND ed.responsibility_code <> '';

-- Kod som inte finns bland ansvarskoderna: bara koden
UPDATE employment_details
SET organizational_unit = responsibility_code
WHERE organizational_unit IS NULL AND responsibility_code IS NOT NULL AND responsibility_code <> '';
