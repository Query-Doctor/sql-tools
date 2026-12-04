import { describe, expect, test } from "vitest";
import { normalizedFingerprint } from "./fingerprint.js";
import { fingerprint, parse } from "./parse.js";

const nf = async (query: string) =>
  normalizedFingerprint(await parse(query), fingerprint);

describe("normalizedFingerprint", () => {
  test("ignores presence and order of bare columns", async () => {
    const base = await nf("SELECT a FROM t");
    expect(await nf("SELECT a, b FROM t")).toBe(base);
    expect(await nf("SELECT b, a, c FROM t")).toBe(base);
    expect(await nf("SELECT t.a, x.b FROM t")).toBe(base);
  });

  test("treats wildcards as bare columns", async () => {
    const base = await nf("SELECT a FROM t");
    expect(await nf("SELECT * FROM t")).toBe(base);
    expect(await nf("SELECT t.* FROM t")).toBe(base);
    expect(await nf("SELECT t.*, a FROM t")).toBe(base);
  });

  test("keeps aggregate targets while ignoring bare columns around them", async () => {
    const base = await nf("SELECT count(*) FROM t");
    expect(await nf("SELECT a, count(*) FROM t")).toBe(base);
    expect(await nf("SELECT count(*), b, a FROM t")).toBe(base);
  });

  test("is independent of the order of surviving targets", async () => {
    const base = await nf("SELECT count(*), sum(x) FROM t");
    expect(await nf("SELECT sum(x), count(*) FROM t")).toBe(base);
    expect(await nf("SELECT a, sum(x), count(*) FROM t")).toBe(base);
  });

  test("distinguishes different sets of aggregates", async () => {
    expect(await nf("SELECT count(*), sum(x) FROM t")).not.toBe(
      await nf("SELECT count(*) FROM t"),
    );
  });

  test("keeps changes outside the select list", async () => {
    expect(await nf("SELECT a FROM t WHERE id = $1 AND x = $2")).not.toBe(
      await nf("SELECT a FROM t WHERE id = $1"),
    );
  });

  describe("recurses into nested selects", () => {
    test("CTE", async () => {
      expect(await nf("WITH c AS (SELECT a, b FROM t) SELECT x FROM c")).toBe(
        await nf("WITH c AS (SELECT b FROM t) SELECT x FROM c"),
      );
    });

    test("FROM subquery", async () => {
      expect(await nf("SELECT x FROM (SELECT a, b FROM t) s")).toBe(
        await nf("SELECT x FROM (SELECT b FROM t) s"),
      );
    });

    test("WHERE subquery", async () => {
      expect(await nf("SELECT x FROM t WHERE id IN (SELECT a FROM u)")).toBe(
        await nf("SELECT x FROM t WHERE id IN (SELECT a, b FROM u)"),
      );
    });

    test("set-operation arms", async () => {
      expect(await nf("SELECT a, b FROM t UNION SELECT c FROM u")).toBe(
        await nf("SELECT a FROM t UNION SELECT c, d FROM u"),
      );
    });

    test("nested set-operation arms", async () => {
      expect(
        await nf("SELECT a FROM t UNION SELECT b FROM u UNION SELECT c FROM v"),
      ).toBe(
        await nf(
          "SELECT a, x FROM t UNION SELECT b FROM u UNION SELECT c, y FROM v",
        ),
      );
    });

    test("a differing aggregate inside a union arm still moves the hash", async () => {
      expect(await nf("SELECT count(*) FROM t UNION SELECT a FROM u")).not.toBe(
        await nf("SELECT sum(x) FROM t UNION SELECT a FROM u"),
      );
    });
  });

  test("returns the plain fingerprint for a non-SELECT", async () => {
    const fp = await nf("UPDATE t SET x = $1 WHERE id = $2");
    expect(typeof fp).toBe("string");
    expect(fp.length).toBeGreaterThan(0);
  });

  test("does not mutate the caller's AST", async () => {
    const ast = await parse("SELECT a, b, c FROM t");
    const before = JSON.stringify(ast);
    await normalizedFingerprint(ast, fingerprint);
    expect(JSON.stringify(ast)).toBe(before);
  });
});
