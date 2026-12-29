-- Community: accounts, sessions, magic links, ratings, comments, reports.
CREATE TABLE users (
    id          uuid PRIMARY KEY,
    email       text UNIQUE,
    name        text NOT NULL,
    avatar      text,
    role        text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    telegram_id bigint UNIQUE,
    google_id   text UNIQUE,
    banned      boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE TABLE login_tokens (
    token_hash text PRIMARY KEY,
    email      text NOT NULL,
    next_path  text NOT NULL DEFAULT '/',
    expires_at timestamptz NOT NULL,
    used       boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- voter_key is "u:<user uuid>" for signed-in voters and "d:<device hash>" for anonymous ones.
CREATE TABLE ratings (
    id         bigserial PRIMARY KEY,
    target     text NOT NULL,
    voter_key  text NOT NULL,
    stars      smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (target, voter_key)
);

CREATE TABLE comments (
    id              bigserial PRIMARY KEY,
    target          text NOT NULL,
    parent_id       bigint REFERENCES comments(id) ON DELETE CASCADE,
    user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body            text NOT NULL,
    status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected', 'hidden')),
    likes           integer NOT NULL DEFAULT 0,
    moderation_note text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    edited_at       timestamptz
);
CREATE INDEX comments_target_idx ON comments(target, status);
CREATE INDEX comments_user_idx ON comments(user_id);
CREATE INDEX comments_status_idx ON comments(status);

CREATE TABLE comment_likes (
    comment_id bigint NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE reports (
    id         bigserial PRIMARY KEY,
    comment_id bigint NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason     text NOT NULL DEFAULT '',
    resolved   boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (comment_id, user_id)
);
