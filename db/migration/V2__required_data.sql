-- Data som appen kräver för att fungera: roller och ärendestatusar.
-- Referensdata (titlar, ansvarskoder, avtal m.m.) konfigureras i Administration,
-- eller läggs in som testdata från installationsguiden i testläge.

INSERT INTO roles (id, name, description, priority) VALUES
  (1, 'SystemAdmin', 'Full systemadministratör med alla rättigheter', 50),
  (2, 'Chef', 'Chef som kan skapa och hantera anställningsärenden', 30),
  (3, 'Administrator', 'Administrator som kan attestera och godkänna ärenden', 20),
  (4, 'Medarbetare', 'Medarbetare med läsrättigheter', 10),
  (10, 'HR', 'Personalavdelning med full behörighet utom systeminställningar', 40);

INSERT INTO case_statuses (id, code, name, description, color, active) VALUES
  (1, 'DRAFT', 'Utkast', 'Ärende under skapande', '#9E9E9E', 1),
  (2, 'ONGOING', 'Pågående', 'Ärende under handläggning', '#2196F3', 1),
  (3, 'PAUSED', 'Pausat', 'Ärende pausat i väntan på information', '#FF9800', 1),
  (4, 'COMPLETED', 'Avslutat', 'Ärende avslutat och godkänt', '#4CAF50', 1),
  (5, 'CANCELLED', 'Avbrutet', 'Ärende avbrutet', '#F44336', 1),
  (6, 'PENDING_APPROVAL', 'Väntar på godkännande', 'Ärende väntar på chefs godkännande', '#FFC107', 1);
