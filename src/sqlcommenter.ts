export interface SQLCommenterTag {
  key: string;
  value: string;
}

export type SQLCommenterExtraction = {
  tags: SQLCommenterTag[];
  queryWithoutTags: string;
};

function unescapeQuotes(text: string): string {
  return text.replaceAll("\\'", "'");
}

/**
 * A key as the sqlcommenter spec writes it, read back. A key that is not valid
 * URL encoding (a writer that never encoded it, such as `100%_sure`) is kept
 * as written rather than dropping the tag.
 */
function decodeKey(key: string): string {
  const unescaped = unescapeQuotes(key);
  try {
    return decodeURIComponent(unescaped);
  } catch {
    return unescaped;
  }
}

/**
 * pgjdbc, asked for generated keys, appends `RETURNING` to the text it was
 * handed, which already ends in the integration's comment.
 */
const DRIVER_RETURNING = /^RETURNING\s[^;]*;?$/i;

/**
 * Splits the SQLCommenter comment off the end of a query and reads its tags.
 * A comment with SQL after it, such as the collapsed `IN` list that
 * pg_stat_statements 18 writes, is part of the query and stays where it is.
 * The one exception is a `RETURNING` clause a driver appended after the
 * comment: the comment is read and the clause stays in the query.
 */
export function extractSqlcommenter(query: string): SQLCommenterExtraction {
  const trimmedQuery = query.trimEnd();
  const startPosition = trimmedQuery.lastIndexOf("/*");
  const endPosition = trimmedQuery.lastIndexOf("*/");
  if (startPosition === -1 || endPosition === -1) {
    return { tags: [], queryWithoutTags: trimmedQuery };
  }
  const afterComment = trimmedQuery.slice(endPosition + 2).trim();
  const driverReturning = DRIVER_RETURNING.test(afterComment);
  if (afterComment && afterComment !== ";" && !driverReturning) {
    return { tags: [], queryWithoutTags: trimmedQuery };
  }
  const queryWithoutTags = driverReturning
    ? `${trimmedQuery.slice(0, startPosition).trimEnd()} ${afterComment}`
    : trimmedQuery.slice(0, startPosition);
  const tagString = trimmedQuery.slice(startPosition + 2, endPosition).trim();
  if (!tagString || typeof tagString !== "string") {
    return { tags: [], queryWithoutTags: queryWithoutTags };
  }
  const tags: SQLCommenterTag[] = [];
  for (const match of tagString.split(",")) {
    const [key, value] = match.split("=");
    // just because a comment has a `,` but not a `=` in it doesn't
    // mean that it's a malformed sqlcommenter tag. It might just be
    // a long comment with good punctuation.
    if (!key || !value) {
      // however, if there was a previously valid tag, the comment
      // is more likely to be a malformed sqlcommenter tag
      if (tags.length > 0) {
        console.warn(
          `Invalid sqlcommenter tag: ${match} in comment: ${tagString}. Ignoring`,
        );
      }
      continue;
    }
    try {
      let sliceStart = 0;
      if (value.startsWith("'")) {
        sliceStart = 1;
      }
      let sliceEnd = value.length;
      if (value.endsWith("'")) {
        sliceEnd -= 1;
      }

      // The sqlcommenter spec encodes a key or value, then escapes `'` as `\'`,
      // so reading one back undoes both, in the reverse order.
      const decoded = decodeURIComponent(
        unescapeQuotes(value.slice(sliceStart, sliceEnd)),
      );
      tags.push({ key: decodeKey(key.trim()), value: decoded });
    } catch (err) {
      // we want to be very conservative with this parser and ignore errors
      console.error(err);
    }
  }
  return { tags, queryWithoutTags };
}
