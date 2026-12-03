-- Display names must be 1–50 characters, matching PATCH /users/me.

-- 1. Fix existing rows that would break the new rule (a data migration)
UPDATE users
SET display_name = left(trim(display_name), 50)
WHERE length(trim(display_name)) > 50;

UPDATE users
SET display_name = 'User ' || id
WHERE length(trim(display_name)) = 0;

-- 2. The new rule
ALTER TABLE users ADD CONSTRAINT display_name_length
    CHECK (length(trim(display_name)) BETWEEN 1 AND 50);
