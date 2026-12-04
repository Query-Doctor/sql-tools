import type { Node } from "@pgsql/types";

export type KeysOfUnion<T> = T extends T ? keyof T : never;

export function is<K extends KeysOfUnion<Node>>(
  node: Node,
  kind: K,
): node is Extract<Node, Record<K, unknown>> {
  return kind in node;
}

export function isANode(node: unknown): node is Node {
  if (typeof node !== "object" || node === null) {
    return false;
  }
  const keys = Object.keys(node);
  return keys.length === 1 && /^[A-Z]/.test(keys[0]);
}

export function getNodeKind(node: Node): KeysOfUnion<Node> {
  const keys = Object.keys(node);
  return keys[0] as KeysOfUnion<Node>;
}
