# Äldre migreringar (före Flyway)

Kördes för hand mot databasen. Deras ändringar ingår i `db/migration/V1__baseline_schema.sql`
och ska inte köras igen. Sparade som historik.

Nya schemaändringar läggs som `db/migration/V<nummer>__<beskrivning>.sql` och körs av Flyway.
