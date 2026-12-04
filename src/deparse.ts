import type { ParseResult } from "@pgsql/types";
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
