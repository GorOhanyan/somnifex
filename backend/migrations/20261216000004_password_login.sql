-- Phone or email + password sign-in, no confirmation.
ALTER TABLE users ADD COLUMN phone text UNIQUE;
ALTER TABLE users ADD COLUMN password_hash text;
