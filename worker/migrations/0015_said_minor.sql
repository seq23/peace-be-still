-- Who said in chat that they are under 18, so chat keeps teen rules for that install from then on.
-- Only the install id and the time: never the words. cleared_at is set only by support (DELETE /api/admin/age-mark).
CREATE TABLE IF NOT EXISTS chat_said_minor (install_id TEXT PRIMARY KEY, at INTEGER NOT NULL, under13 INTEGER NOT NULL DEFAULT 0, cleared_at INTEGER);
INSERT OR IGNORE INTO schema_version (migration) VALUES ('0015_said_minor');
