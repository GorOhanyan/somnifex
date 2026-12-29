-- VK ID login replaces Google.
ALTER TABLE users ADD COLUMN vk_id bigint UNIQUE;

-- Login provider keys edited in the admin panel (override environment variables).
CREATE TABLE settings (
    key        text PRIMARY KEY,
    value      text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
