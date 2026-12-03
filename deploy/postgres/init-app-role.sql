-- Least-privilege PostgreSQL role for the Global Weighing application backend.
-- Replace 'REPLACE_WITH_STRONG_APP_PASSWORD' via deployment provisioning before first boot.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'gwe_app') THEN
    CREATE ROLE gwe_app WITH LOGIN PASSWORD 'REPLACE_WITH_STRONG_APP_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE globalweighing_enterprise TO gwe_app;
GRANT USAGE ON SCHEMA public TO gwe_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gwe_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO gwe_app;
