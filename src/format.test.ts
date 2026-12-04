import { test, expect } from "vitest";
import { formatSql } from "./format.js";

// Findings are placed by offset into the formatted text, so these expected
// strings pin it byte for byte: changing one moves every Finding on that
// shape of query.

test("formats a tagged query with keywords upper-cased, one clause per line", () => {
  const query = `select "id" from "users" where "users"."id" = $1 limit $2/*db_driver='drizzle',file='src%2Fdb%2Fseed.ts%3A388%3A6',func_name='runSeed'*/`;

  expect(formatSql(query)).toBe(
    `SELECT\n  "id"\nFROM\n  "users"\nWHERE\n  "users"."id" = $1\nLIMIT\n  $2 /*db_driver='drizzle',file='src%2Fdb%2Fseed.ts%3A388%3A6',func_name='runSeed'*/\n`,
  );
});

test("indents a CTE body and keeps casts and line comments in place", () => {
  const query = `with recent as (select "id", "created_at"::date as day from "ci_runs" where "project_id" = $1 -- the project\n) select day, count(*)::int as runs from recent group by day order by day desc limit $2 /*file='src%2Fci%2Fci.repository.ts%3A40%3A5'*/`;

  expect(formatSql(query)).toBe(
    `WITH\n  recent AS (\n    SELECT\n      "id",\n      "created_at"::date AS DAY\n    FROM\n      "ci_runs"\n    WHERE\n      "project_id" = $1 -- the project\n  )\nSELECT\n  DAY,\n  count(*)::int AS runs\nFROM\n  recent\nGROUP BY\n  DAY\nORDER BY\n  DAY DESC\nLIMIT\n  $2 /*file='src%2Fci%2Fci.repository.ts%3A40%3A5'*/\n`,
  );
});

test("keeps a leading byte-order mark in front of the formatted text", () => {
  expect(formatSql("\uFEFFselect 1")).toBe("\uFEFFSELECT\n  1\n");
});

test("turns CRLF and lone CR line endings into LF, inside string literals too", () => {
  expect(formatSql("select 'a\r\nb'\r\nfrom t\rwhere x = 1")).toBe(
    "SELECT\n  'a\nb'\nFROM\n  t\nWHERE\n  x = 1\n",
  );
});

test("returns an empty string for text that is only whitespace", () => {
  expect(formatSql(" \r\n\t ")).toBe("");
});

test("throws on text it cannot parse", () => {
  expect(() => formatSql("select (1")).toThrow();
});
