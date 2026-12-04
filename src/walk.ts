import type { Node } from "@pgsql/types";
import { isANode } from "./ast-utils.js";

/**
 * Visits every wrapped node under `node`, depth first, parents before their
 * children. A set-operation arm (`larg`/`rarg`) is an inlined `SelectStmt`
 * body rather than a wrapped node, so it is walked into but not visited.
 *
 * The same order as Query Doctor's own walker, which the fingerprints were
 * first computed with.
 */
export function walk(node: Node, visit: (node: Node) => void): void {
  visitAll(node, visit);
}

function visitAll(node: unknown, visit: (node: Node) => void): void {
  if (isANode(node)) visit(node);
  if (typeof node !== "object" || node === null) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (isANode(item)) visitAll(item, visit);
    }
  } else if (isANode(node)) {
    const keys = Object.keys(node);
    // @ts-expect-error | nodes don't allow dynamic access but it's the only way to do it
    visitAll(node[keys[0]], visit);
  } else {
    for (const child of Object.values(node)) visitAll(child, visit);
  }
}
