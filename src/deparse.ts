import type { Node, ParseResult } from "@pgsql/types";
import {
  deparse as deparseTree,
  deparseSync as deparseTreeSync,
} from "pgsql-deparser";

/**
 * Turns an AST from `@query-doctor/sql-tools/parse` back into SQL on one line.
 * Comments and the original layout are not in the AST, so they are not in the
 * output. Pure TypeScript: no WebAssembly is loaded.
 */
export async function deparse(ast: ParseResult): Promise<string> {
  return deparseTree(ast, { pretty: false });
}

/** {@link deparse}, synchronously. */
export function deparseSync(ast: ParseResult): string {
  return deparseTreeSync(ast, { pretty: false });
}

export interface DeparseNodeOptions {
  /**
   * Lays the SQL out over several lines, one clause per line, indented.
   * Defaults to `false`: one line, as {@link deparse} writes it. An expression
   * with no clause of its own reads the same either way, except a `CASE`.
   */
  pretty?: boolean;
}

/**
 * Turns one node of an AST back into SQL: a statement, a clause such as a
 * `WHERE` condition, an expression or a type cast, taken from a tree
 * `@query-doctor/sql-tools/parse` returned or built by hand. The node is not
 * changed.
 */
export function deparseNode(
  node: Node,
  options: DeparseNodeOptions = {},
): string {
  return deparseTreeSync(node, { pretty: options.pretty ?? false });
}
