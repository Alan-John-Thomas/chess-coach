ALTER TABLE position_cache
ALTER COLUMN evaluation TYPE DOUBLE PRECISION
USING evaluation::double precision;
