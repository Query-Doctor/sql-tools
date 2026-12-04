import { expect, test } from "vitest";
import { normalizedFingerprint } from "./fingerprint.js";
import { fingerprint, parse } from "./parse.js";

/**
 * Hashes Query Doctor stores, computed before these tools moved into this
 * package (libpg_query 17.6.10, pgsql-deparser 17.18.5). A dependency bump
 * that moves any of them changes every stored hash for that query shape, so
 * it fails here first.
 */
const GOLDEN = [
  {
    query:
      "SELECT recorded_on, metric_1, metric_2, metric_3, metric_4, metric_5, metric_6, metric_7, metric_8, metric_9, metric_10, metric_11, metric_12, metric_13, metric_14, metric_15, metric_16, metric_17\n            FROM observations\n            WHERE planting_id = $1",
    hash: "6bbc642c7d0db67e",
    normalizedHash: "553f22d6707cf5ed",
  },
  {
    query: "SELECT status, priority FROM shipments WHERE status = $1",
    hash: "5cd8d90c5a5c6798",
    normalizedHash: "9e8f4a6c920e5c6d",
  },
  {
    query:
      "SELECT a.id, b.id\n            FROM plantings a\n            JOIN plantings b ON b.plot_id = a.plot_id AND b.id <> a.id\n            WHERE a.cultivar_id = $1",
    hash: "b4e0a185100eaf33",
    normalizedHash: "12ca78d76fef997d",
  },
  {
    query:
      "SELECT id FROM shipments\n            WHERE grower_id = $1\n            ORDER BY delivered_at DESC NULLS LAST, priority ASC",
    hash: "a0aeb116f3ccf28a",
    normalizedHash: "83c6d9c8ddd9f7cf",
  },
  {
    query:
      "SELECT id FROM catalog_entries\n            WHERE search_vector @@ plainto_tsquery($1)",
    hash: "c5440d7f622b1e0d",
    normalizedHash: "cb1474faf8708f3a",
  },
  {
    query:
      "SELECT p.id FROM plantings p\n            WHERE EXISTS (\n              SELECT 1 FROM harvest_notes h\n              WHERE h.planting_id = p.id AND h.weight_g > $1\n            )",
    hash: "a45aa7ffea0d86ae",
    normalizedHash: "34017e9b103593d7",
  },
];

test.each(GOLDEN)("fingerprints $hash as before", async ({ query, hash }) => {
  expect(await fingerprint(query)).toBe(hash);
});

test.each(GOLDEN)(
  "normalizes $hash to $normalizedHash as before",
  async ({ query, normalizedHash }) => {
    expect(await normalizedFingerprint(await parse(query), fingerprint)).toBe(
      normalizedHash,
    );
  },
);
