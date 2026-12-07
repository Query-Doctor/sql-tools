import { expect, test } from "vitest";
import { extractSqlcommenter } from "./sqlcommenter.js";

test("reads the tags of a trailing comment and returns the query without it", () => {
  const query = `SELECT * FROM FOO /*action='%2Fparam*d',controller='index',framework='spring',
traceparent='00-5bd66ef5095369c7b0d1f8f4bd33716a-c532cb4098ac3dd2-01',
tracestate='congo%3Dt61rcWkgMzE%2Crojo%3D00f067aa0ba902b7'*/`;

  expect(extractSqlcommenter(query)).toStrictEqual({
    tags: [
      { key: "action", value: "/param*d" },
      { key: "controller", value: "index" },
      { key: "framework", value: "spring" },
      {
        key: "traceparent",
        value: "00-5bd66ef5095369c7b0d1f8f4bd33716a-c532cb4098ac3dd2-01",
      },
      { key: "tracestate", value: "congo=t61rcWkgMzE,rojo=00f067aa0ba902b7" },
    ],
    queryWithoutTags: "SELECT * FROM FOO ",
  });
});

test("reads back keys and values that needed escaping", () => {
  // Emitted by @query-doctor/sqlcommenter-drizzle's `serializeTags`, which URL-encodes
  // keys and values and then escapes `'` as `\'`, as the sqlcommenter spec says.
  const query = String.raw`SELECT 1 /*backslash='a%5C\'b',db_driver='drizzle',func_name='it\'s',k\'q='w',k%3Dq='v',path='%2Fsrc%2Fa%20b.ts%3A1%3A2',quote_end='end\'',route%20parameter='x'*/`;

  expect(extractSqlcommenter(query).tags).toStrictEqual([
    { key: "backslash", value: String.raw`a\'b` },
    { key: "db_driver", value: "drizzle" },
    { key: "func_name", value: "it's" },
    { key: "k'q", value: "w" },
    { key: "k=q", value: "v" },
    { key: "path", value: "/src/a b.ts:1:2" },
    { key: "quote_end", value: "end'" },
    { key: "route parameter", value: "x" },
  ]);
});

test("keeps a key that is not valid URL encoding as written", () => {
  expect(
    extractSqlcommenter("SELECT 1 /*100%_sure='yes'*/").tags,
  ).toStrictEqual([{ key: "100%_sure", value: "yes" }]);
});

test("leaves a query without a comment as it was, minus trailing whitespace", () => {
  expect(extractSqlcommenter("SELECT 1  \n")).toStrictEqual({
    tags: [],
    queryWithoutTags: "SELECT 1",
  });
});

test("leaves the collapsed IN list pg_stat_statements writes in place", () => {
  const query = 'SELECT * FROM "items" WHERE "items"."id" IN ($1 /*, ... */)';
  expect(extractSqlcommenter(query)).toStrictEqual({
    tags: [],
    queryWithoutTags: query,
  });
});

test("reads a trailing comment after a collapsed IN list", () => {
  const query =
    'SELECT * FROM "items" WHERE "items"."id" IN ($1 /*, ... */) /* key=value */';
  expect(extractSqlcommenter(query)).toStrictEqual({
    tags: [{ key: "key", value: "value" }],
    queryWithoutTags:
      'SELECT * FROM "items" WHERE "items"."id" IN ($1 /*, ... */) ',
  });
});

test("reads a trailing comment that the driver followed with RETURNING", () => {
  // pgjdbc asked for generated keys appends RETURNING to the text it was handed,
  // after the comment an integration appended. These are the texts
  // pg_stat_statements stored for a Hibernate and a MyBatis insert.
  expect(
    extractSqlcommenter(
      "insert into note (text) values ($1)/*db_driver='hibernate',file='src%2FNotes.java%3A12'*/\nRETURNING *",
    ),
  ).toStrictEqual({
    tags: [
      { key: "db_driver", value: "hibernate" },
      { key: "file", value: "src/Notes.java:12" },
    ],
    queryWithoutTags: "insert into note (text) values ($1) RETURNING *",
  });
  expect(
    extractSqlcommenter(
      `insert into customer (id, name) values (default, $1)/*db_driver='mybatis'*/\nRETURNING "id"`,
    ),
  ).toStrictEqual({
    tags: [{ key: "db_driver", value: "mybatis" }],
    queryWithoutTags: `insert into customer (id, name) values (default, $1) RETURNING "id"`,
  });
});

test("keeps a comment followed by more than a RETURNING clause in the query", () => {
  const query = "update t set a = 1 /* note */ where id = 2 returning id";
  expect(extractSqlcommenter(query)).toStrictEqual({
    tags: [],
    queryWithoutTags: query,
  });
});
