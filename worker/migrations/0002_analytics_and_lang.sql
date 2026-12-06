-- Content language (fa = Persian site, en = English site)
ALTER TABLE content_items ADD COLUMN lang TEXT NOT NULL DEFAULT 'fa' CHECK (lang IN ('fa','en'));
CREATE INDEX IF NOT EXISTS idx_content_lang_public ON content_items(type, lang, status, created_at DESC);

-- Privacy-friendly analytics: no cookies, no raw IPs. Visitors are counted with a daily-rotating hash.
CREATE TABLE IF NOT EXISTS analytics_daily (
  day TEXT NOT NULL,
  host TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, host, path)
);
CREATE TABLE IF NOT EXISTS analytics_visits (
  day TEXT NOT NULL,
  host TEXT NOT NULL,
  vhash TEXT NOT NULL,
  path TEXT NOT NULL,
  PRIMARY KEY (day, host, vhash, path)
);
CREATE TABLE IF NOT EXISTS analytics_site_visitors (
  day TEXT NOT NULL,
  host TEXT NOT NULL,
  vhash TEXT NOT NULL,
  PRIMARY KEY (day, host, vhash)
);
CREATE TABLE IF NOT EXISTS analytics_dim (
  day TEXT NOT NULL,
  host TEXT NOT NULL,
  dim TEXT NOT NULL,
  val TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, host, dim, val)
);
CREATE TABLE IF NOT EXISTS analytics_titles (
  host TEXT NOT NULL,
  path TEXT NOT NULL,
  title TEXT NOT NULL,
  PRIMARY KEY (host, path)
);
