-- When the user gave consent to personal data processing (152-ФЗ ст. 9). Existing rows stay NULL.
ALTER TABLE users ADD COLUMN consent_at timestamptz;
ALTER TABLE users ALTER COLUMN consent_at SET DEFAULT now();
