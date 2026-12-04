import { expect, test } from "vitest";
import { deparse, deparseSync } from "./deparse.js";
import { parse } from "./parse.js";

test("turns an AST back into SQL on one line", async () => {
  const ast = await parse("select a, b from t where id in (1,2) order by a");
  expect(await deparse(ast)).toBe(
    "SELECT a, b FROM t WHERE id IN (1, 2) ORDER BY a",
  );
  expect(deparseSync(ast)).toBe(
    "SELECT a, b FROM t WHERE id IN (1, 2) ORDER BY a",
  );
});

test("drops comments, which the AST does not carry", async () => {
  const ast = await parse("select 1 -- why\n/* tag='x' */");
  expect(await deparse(ast)).toBe("SELECT 1");
});

test("parses back to the same fingerprint it came from", async () => {
  const { fingerprint } = await import("./parse.js");
  const sql =
    "with recent as (select id from runs where project = $1) select count(*) from recent";
  expect(await fingerprint(await deparse(await parse(sql)))).toBe(
    await fingerprint(sql),
  );
});
