// Validation rules shared by several routes

const { z } = require('zod');

const NAME_MESSAGE = 'Display name must be between 1 and 50 characters';

// A display name: text, trimmed, 1 to 50 characters (the same as the database's
// CHECK constraint in db/migrations/002_display_name_check.sql).
const displayName = z.string(NAME_MESSAGE).trim().min(1, NAME_MESSAGE).max(50, NAME_MESSAGE);

module.exports = { NAME_MESSAGE, displayName };
