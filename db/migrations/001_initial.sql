-- Social App schema, written exercise by exercise.
-- Applied by `npm run migrate` (db/migrate.js); never edit it after it has run.

-- Exercise 1: users
CREATE TABLE users(
     id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     display_name TEXT NOT NULL,
     password_hash TEXT NOT NULL,
     bio TEXT,
     date_created TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exercise 2: posts
CREATE TABLE posts(
user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
body     TEXT  NOT NULL CHECK (length(trim(body)) BETWEEN 10 AND 500),
edited_at TIMESTAMPTZ,
like_count INT NOT NULL DEFAULT 0 CHECK (like_count >= 0),
time_created TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exercise 3: likes
CREATE TABLE likes(
user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
post_id BIGINT  NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
PRIMARY KEY (user_id, post_id),
time_created TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exercise 4: comments
CREATE TABLE comments(
id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
post_id BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 10 AND 500),
time_created TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Exercise 5: friendships
CREATE TYPE friendship AS ENUM ('pending', 'accepted');
CREATE TABLE friendships(
sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
receiver_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
PRIMARY KEY (sender_id, receiver_id),
status friendship NOT NULL DEFAULT 'pending',
time_sent TIMESTAMPTZ NOT NULL DEFAULT now(),
CHECK(sender_id<>receiver_id));
CREATE UNIQUE INDEX request_order ON friendships ( least(sender_id, receiver_id), greatest(sender_id, receiver_id));

-- Indexes for the feed (Lesson 11)
CREATE INDEX posts_user_time_idx ON posts (user_id, time_created DESC, id DESC);
CREATE INDEX likes_post_idx ON likes (post_id);
CREATE INDEX comments_post_idx ON comments (post_id);
