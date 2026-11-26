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
