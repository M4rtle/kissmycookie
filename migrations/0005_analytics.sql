CREATE TABLE IF NOT EXISTS analytics_daily (
 day TEXT NOT NULL, target TEXT NOT NULL, source TEXT NOT NULL,
 country TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL,
 views INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(day,target,source,country,region,city)
);
