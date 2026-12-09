import type { Node, SelectStmt } from "@pgsql/types";
import { describe, expect, test } from "vitest";
import { deparse, deparseNode, deparseSync } from "./deparse.js";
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

async function statementOf(sql: string): Promise<Node> {
  const stmt = (await parse(sql)).stmts?.[0]?.stmt;
  if (!stmt) throw new Error(`no statement in ${sql}`);
  return stmt;
}

async function selectOf(sql: string): Promise<SelectStmt> {
  const stmt = await statementOf(sql);
  if (!("SelectStmt" in stmt)) throw new Error(`not a SELECT: ${sql}`);
  return stmt.SelectStmt;
}

function valueOf(select: SelectStmt, column: number): Node {
  const target = select.targetList?.[column];
  if (!target || !("ResTarget" in target) || !target.ResTarget.val) {
    throw new Error(`no value in column ${column}`);
  }
  return target.ResTarget.val;
}

describe("deparseNode", () => {
  const SELECT =
    "select o.id, case when o.total > 100 then 'big' else 'small' end as size, count(*) from orders o join customers c on c.id = o.customer_id where o.status = $1 and o.created_at > now() - interval '7 days' group by o.id order by o.id desc limit 10";

  test("turns a statement node into SQL on one line", async () => {
    expect(deparseNode(await statementOf(SELECT))).toBe(
      "SELECT o.id, CASE WHEN o.total > 100 THEN 'big' ELSE 'small' END AS size, count(*) FROM orders AS o JOIN customers AS c ON c.id = o.customer_id WHERE o.status = $1 AND o.created_at > (now() - '7 days'::interval) GROUP BY o.id ORDER BY o.id DESC LIMIT 10",
    );
  });

  test("deparses a statement node as deparse does its tree", async () => {
    const ast = await parse(SELECT);
    expect(deparseNode(await statementOf(SELECT))).toBe(deparseSync(ast));
  });

  test("lays a statement node out over several lines when asked", async () => {
    expect(deparseNode(await statementOf(SELECT), { pretty: true })).toBe(
      [
        "SELECT",
        "  o.id,",
        "  CASE ",
        "    WHEN o.total > 100 THEN 'big' ",
        "    ELSE 'small' ",
        "  END AS size,",
        "  count(*)",
        "FROM orders AS o",
        "JOIN customers AS c ON c.id = o.customer_id",
        "WHERE",
        "  o.status = $1",
        "  AND o.created_at > (now() - '7 days'::interval)",
        "GROUP BY",
        "  o.id",
        "ORDER BY",
        "  o.id DESC",
        "LIMIT 10",
      ].join("\n"),
    );
  });

  test("lays out a CTE and a subquery over several lines when asked", async () => {
    const stmt = await statementOf(
      "with x as (select id from a where b = 1) select * from x where id in (select id from y)",
    );
    expect(deparseNode(stmt, { pretty: true })).toBe(
      "WITH \n  x AS (SELECT id\n  FROM a\n  WHERE\n    b = 1)\nSELECT *\nFROM x\nWHERE\n  id IN (SELECT id\nFROM y)",
    );
    expect(deparseNode(stmt)).toBe(
      "WITH x AS (SELECT id FROM a WHERE b = 1) SELECT * FROM x WHERE id IN (SELECT id FROM y)",
    );
  });

  test("turns a WHERE clause into SQL", async () => {
    const where = (await selectOf(SELECT)).whereClause;
    if (!where) throw new Error("no WHERE clause");
    expect(deparseNode(where)).toBe(
      "o.status = $1 AND o.created_at > (now() - '7 days'::interval)",
    );
    expect(deparseNode(where, { pretty: true })).toBe(
      "o.status = $1\n  AND o.created_at > (now() - '7 days'::interval)",
    );
  });

  test("turns a CASE expression into SQL", async () => {
    const value = valueOf(await selectOf(SELECT), 1);
    expect(deparseNode(value)).toBe(
      "CASE WHEN o.total > 100 THEN 'big' ELSE 'small' END",
    );
    expect(deparseNode(value, { pretty: true })).toBe(
      "CASE \n  WHEN o.total > 100 THEN 'big' \n  ELSE 'small' \nEND",
    );
  });

  test.each([
    ["select o.id from orders o", "o.id"],
    ['select "Order"."Id" from "Order"', '"Order"."Id"'],
    ["select lower(email) from users", "lower(email)"],
    ["select coalesce(a, b) from t", "COALESCE(a, b)"],
    [
      "select date_trunc('day', created_at) from t",
      "date_trunc('day', created_at)",
    ],
    ["select a + b * 2 from t", "a + (b * 2)"],
  ])(
    "turns the expression in %s into %s, on one line either way",
    async (sql, expected) => {
      const value = valueOf(await selectOf(sql), 0);
      expect(deparseNode(value)).toBe(expected);
      expect(deparseNode(value, { pretty: true })).toBe(expected);
    },
  );

  test("turns a star field of a column reference into SQL", async () => {
    const value = valueOf(await selectOf("select t.* from t"), 0);
    if (!("ColumnRef" in value)) throw new Error("not a column reference");
    const star = value.ColumnRef.fields?.[1];
    if (!star) throw new Error("no star field");
    expect(deparseNode(star)).toBe("*");
  });

  test.each([
    ["int[]", "CAST($1 AS int[])"],
    ["timestamp with time zone", "CAST($1 AS timestamp with time zone)"],
    ["varchar(20)", "CAST($1 AS varchar(20))"],
    ["numeric(10,2)", "CAST($1 AS numeric(10, 2))"],
  ])("turns a cast of a parameter to %s into %s", async (type, expected) => {
    const value = valueOf(await selectOf(`select $1::${type}`), 0);
    if (!("TypeCast" in value)) throw new Error("not a cast");
    const cast: Node = {
      TypeCast: {
        arg: { ParamRef: { number: 1 } },
        typeName: value.TypeCast.typeName,
      },
    };
    expect(deparseNode(cast)).toBe(expected);
    expect(deparseNode(cast, { pretty: true })).toBe(expected);
  });

  test("puts an UPDATE's SET list on one line with a space after each comma", async () => {
    const stmt = await statementOf("update t set a = $1, b = $2 where id = $3");
    expect(deparseNode(stmt)).toBe("UPDATE t SET a = $1, b = $2 WHERE id = $3");
  });

  test("parses back to the fingerprint it came from, laid out or not", async () => {
    const { fingerprint } = await import("./parse.js");
    const stmt = await statementOf(SELECT);
    expect(await fingerprint(deparseNode(stmt))).toBe(
      await fingerprint(SELECT),
    );
    expect(await fingerprint(deparseNode(stmt, { pretty: true }))).toBe(
      await fingerprint(SELECT),
    );
  });

  test("leaves the node it is given unchanged", async () => {
    const stmt = await statementOf(SELECT);
    const before = JSON.stringify(stmt);
    deparseNode(stmt, { pretty: true });
    deparseNode(stmt);
    expect(JSON.stringify(stmt)).toBe(before);
  });
});
