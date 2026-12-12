-- PostGIS adds map-aware column types and functions (distance, "within", spatial indexes).
-- Neon supports it; it only needs switching on once per database.
CREATE EXTENSION IF NOT EXISTS postgis;
