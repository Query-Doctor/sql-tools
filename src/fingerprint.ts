import type { Node, ParseResult } from "@pgsql/types";
import { deparseSync } from "pgsql-deparser";
import { is } from "./ast-utils.js";
import { walk } from "./walk.js";

/**
 * A function that fingerprints a SQL string. Injected so this module stays
 * free of a fingerprint runtime dependency, mirroring how `Analyzer` accepts
 * an injected parser. In practice this is `fingerprint` from
 * `@query-doctor/sql-tools/parse`.
 */
export type FingerprintFn = (query: string) => Promise<string>;

type SelectStmt = Extract<Node, { SelectStmt: unknown }>["SelectStmt"];

/** A one-column select list, `SELECT 1`, for a select list a key ignores. */
export const SELECT_LIST_PLACEHOLDER: Node = {
  ResTarget: {
    val: { A_Const: { ival: { ival: 1 }, location: -1 } },
    location: -1,
  },
};

/**
 * A "bare column" target: any `ColumnRef`, including `a`, qualified `t.a`, and
 * the wildcards `*` and `t.*`. `count(*)`, `a + b`, literals, and `AS` aliases
 * are not column refs and survive normalization.
 */
function isBareColumn(target: Node): boolean {
  if (!is(target, "ResTarget")) return false;
  const val = target.ResTarget.val;
  if (!val) return false;
  return is(val, "ColumnRef");
}

/**
 * Set-operation arms (`larg`/`rarg`) are inlined `SelectStmt` bodies rather
 * than wrapped `{ SelectStmt }` nodes, so `walk` never emits them.
 * Drill into them explicitly; they can nest (`a UNION b UNION c`).
 */
function normalizeSelect(select: SelectStmt): void {
  const targetList = select.targetList;
  if (targetList) {
    const survivors = targetList.filter((t) => !isBareColumn(t));
    if (survivors.length > 1) {
      const keyed = survivors.map((t) => ({ key: deparseSync(t), t }));
      keyed.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      select.targetList = keyed.map((k) => k.t);
    } else {
      select.targetList = survivors.length
        ? survivors
        : [SELECT_LIST_PLACEHOLDER];
    }
  }
  if (select.larg) normalizeSelect(select.larg);
  if (select.rarg) normalizeSelect(select.rarg);
}

/**
 * Fingerprint a query while normalizing every SELECT target list in the tree
 * so that the presence and order of bare column references don't affect the
 * result. Applies to the top-level SELECT as well as SELECTs nested in CTEs,
 * subqueries, and set-operation arms. A change to the set of
 * aggregates/expressions, the WHERE, the FROM, etc. still moves it.
 *
 * Takes the already-parsed AST and an injected {@link FingerprintFn} so core
 * needs no parser or fingerprint runtime. The AST is cloned before mutation.
 */
export async function normalizedFingerprint(
  ast: ParseResult,
  fingerprint: FingerprintFn,
): Promise<string> {
  return fingerprintAfter(ast, fingerprint, (node) => {
    if (is(node, "SelectStmt")) normalizeSelect(node.SelectStmt);
  });
}

/**
 * Fingerprint a copy of `ast` after `rewrite` has run on every node of every
 * statement. The caller's AST is left as it was.
 */
export async function fingerprintAfter(
  ast: ParseResult,
  fingerprint: FingerprintFn,
  rewrite: (node: Node) => void,
): Promise<string> {
  const cloned: ParseResult = JSON.parse(JSON.stringify(ast));
  for (const raw of cloned.stmts ?? []) {
    if (raw.stmt) walk(raw.stmt, rewrite);
  }
  return fingerprint(deparseSync(cloned));
}
