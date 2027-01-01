-- Who said in chat that they are under 18, so chat keeps teen rules for that install from then on.
-- Only the install id and the time: never the words. Never cleared.
CREATE TABLE IF NOT EXISTS chat_said_minor (install_id TEXT PRIMARY KEY, at INTEGER NOT NULL);
INSERT OR IGNORE INTO schema_version (migration) VALUES ('0015_said_minor');
