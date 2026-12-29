-- Names added from searches: checked by an AI classifier, described by AI, approved by an admin.
CREATE TABLE ai_names (
    slug        text PRIMARY KEY,
    name        text NOT NULL,
    name_key    text NOT NULL UNIQUE,
    gender      text NOT NULL CHECK (gender IN ('m', 'f')),
    letter      text NOT NULL,
    origin      text NOT NULL DEFAULT '',
    meaning     text NOT NULL,
    description text NOT NULL,
    query       text NOT NULL,
    approved    boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_names_approved_idx ON ai_names(approved, created_at DESC);

-- Searches the classifier said are not names, so the same query does not reach the AI again.
CREATE TABLE name_rejects (
    query_key  text PRIMARY KEY,
    reason     text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
