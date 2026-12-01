CREATE TABLE IF NOT EXISTS benefit_daily (
  day TEXT NOT NULL,
  campaign TEXT NOT NULL,
  placement TEXT NOT NULL CHECK (placement IN ('feed','map')),
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day,campaign,placement)
) WITHOUT ROWID;
