-- Store-button taps per Facebook Page: a tap on a page opened with one of our Pages' tags (?ct=fb-...,
-- content/store-links.mjs PAGE_TAGS) adds 1 here as well as to store_taps. One row per UTC day, tag and store.
-- Counts only: no cookie, IP or user agent. Additive only.
-- schema_version 4's applied_at is the day counting started (GET /api/social-visits store.pages_counting_since).
CREATE TABLE IF NOT EXISTS store_tag_taps (
  day TEXT NOT NULL,
  tag TEXT NOT NULL,
  store TEXT NOT NULL CHECK (store IN ('ios', 'play')),
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, tag, store)
);
INSERT OR IGNORE INTO schema_version (version, applied_at) VALUES (4, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));
