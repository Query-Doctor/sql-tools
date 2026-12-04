import { formatDialect, postgresql } from "sql-formatter";

const BYTE_ORDER_MARK = "\uFEFF";

/**
 * Formats a SQL text for display. Findings are placed by offset into the
 * formatted text, so its output must not drift: a leading byte-order mark is
 * kept, \r\n and lone \r become \n, and blank text becomes "".
 *
 * Throws when sql-formatter cannot parse the text.
 */
export function formatSql(query: string): string {
  const hasByteOrderMark = query.startsWith(BYTE_ORDER_MARK);
  const text = (hasByteOrderMark ? query.slice(1) : query).replace(
    /\r\n?/g,
    "\n",
  );
  const formatted =
    text.trim().length === 0
      ? ""
      : formatDialect(text, { dialect: postgresql, keywordCase: "upper" }) +
        "\n";
  return hasByteOrderMark ? BYTE_ORDER_MARK + formatted : formatted;
}
