-- A person can be several things at once (customer + supplier + employee …): person_type stays the PRIMARY type, person_roles lists all roles (comma separated).
ALTER TABLE customers ADD COLUMN IF NOT EXISTS person_roles VARCHAR(60) NULL;
