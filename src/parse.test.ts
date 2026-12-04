import { beforeAll, expect, test } from "vitest";
import { fingerprint, loadModule, normalize, parse, scan } from "./parse.js";

beforeAll(async () => {
  await loadModule();
});

test("parses SQL into Postgres 17's AST", async () => {
  const ast = await parse("select id from users where id = $1");
  expect(Math.floor((ast.version ?? 0) / 10_000)).toBe(17);
  expect(Object.keys(ast.stmts?.[0]?.stmt ?? {})).toEqual(["SelectStmt"]);
});

test("fingerprints two queries that differ only in constants the same", async () => {
  expect(await fingerprint("select * from t where id = 1")).toBe(
    await fingerprint("SELECT *\nFROM t WHERE id = 42"),
  );
});

test("normalizes constants into parameters", async () => {
  expect(
    await normalize("select * from t where id in (1,2) and name = 'x'"),
  ).toBe("select * from t where id in ($1,$2) and name = $3");
});

test("scans SQL into tokens with their offsets", async () => {
  const { tokens } = await scan("select 'x'");
  expect(tokens.map(({ start, end, text }) => ({ start, end, text }))).toEqual([
    { start: 0, end: 6, text: "select" },
    { start: 7, end: 10, text: "'x'" },
  ]);
});

test("rejects SQL Postgres 17 cannot parse", async () => {
  await expect(parse("select from from")).rejects.toThrow(/syntax error/);
});
