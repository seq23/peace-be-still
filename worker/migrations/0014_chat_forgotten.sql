-- A memory delete can arrive while the summary of an earlier message is still being written. The delete's time is
-- kept for a day so that late write is dropped (memory.ts). The anonymous install id and a time, no words.
CREATE TABLE IF NOT EXISTS chat_forgotten (install_id TEXT PRIMARY KEY, at INTEGER NOT NULL);

INSERT OR IGNORE INTO schema_version (migration) VALUES ('0014_chat_forgotten');
