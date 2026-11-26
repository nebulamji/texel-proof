-- The register: one row per piece, first wallet wins. Each entry carries the hash of the one before it.
CREATE TABLE IF NOT EXISTS book (
  n INTEGER PRIMARY KEY,
  hash TEXT NOT NULL UNIQUE,
  file_sha256 TEXT NOT NULL UNIQUE,
  output_id TEXT NOT NULL UNIQUE,
  texel_tx TEXT NOT NULL UNIQUE,
  fee_tx TEXT UNIQUE,
  wallet TEXT NOT NULL,
  entry TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS book_wallet ON book (wallet);

-- Every use of the hosted service, so the numbers are ours to show: pieces proven, wallets, checks, lints.
CREATE TABLE IF NOT EXISTS uses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,          -- verify | lint | register
  ok INTEGER NOT NULL,
  output_id TEXT,
  wallet TEXT,
  model TEXT
);
CREATE INDEX IF NOT EXISTS uses_kind ON uses (kind, ok);
