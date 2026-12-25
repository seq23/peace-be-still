-- Crash reports from adults' phones (src/crash.ts). Additive only. One row per report: the kind of error, the
-- positions in our own code, the app version and update, the phone model, the system version and the time. No
-- install id, no IP address, no words from anyone. at is when we received it; deleted 90 days later (cleanup.ts).
CREATE TABLE IF NOT EXISTS crash_report (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, type TEXT NOT NULL, frames TEXT NOT NULL, app_version TEXT NOT NULL, app_update TEXT, model TEXT NOT NULL, os TEXT NOT NULL, os_version TEXT NOT NULL, crashed_at TEXT);

INSERT OR IGNORE INTO schema_version (migration) VALUES ('0013_crash_report');
