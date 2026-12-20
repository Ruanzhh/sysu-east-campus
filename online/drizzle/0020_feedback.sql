CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL,
  category TEXT NOT NULL,
  nickname TEXT,
  message TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);
