/**
 * Represents an identifier in postgres that is subject
 * to quoting rules. The {@link toString} rule behaves
 * exactly like calling `select quote_ident($1)` in postgres
 */
export class PgIdentifier {
  private constructor(
    private readonly value: string,
    private readonly quoted: boolean,
  ) {}

  /**
   * Constructs an identifier from a single part (column or table name).
   * When quoting identifiers like `select table.col` use {@link fromParts} instead
   */
  static fromString(identifier: string): PgIdentifier {
    const identifierRegex = /^[a-z_][a-z0-9_]*$/;
    const match = identifier.match(/^"(.+)"$/);
    if (match) {
      const value = match[1];
      const quoted =
        !identifierRegex.test(value) ||
        this.reservedKeywords.has(value.toLowerCase());
      return new PgIdentifier(value, quoted);
    }
    const quoted =
      !identifierRegex.test(identifier) ||
      this.reservedKeywords.has(identifier.toLowerCase());
    return new PgIdentifier(identifier, quoted);
  }

  /**
   * Quotes parts of an identifier like `select schema.table.col`.
   * A separate function is necessary because postgres will treat
   * `select "HELLO.WORLD"` as a column name. It has to be like
   * `select "HELLO"."WORLD"` instead.
   */
  static fromParts(...identifiers: (string | PgIdentifier)[]): PgIdentifier {
    return new PgIdentifier(
      identifiers
        .map((identifier) => {
          if (typeof identifier === "string") {
            return PgIdentifier.fromString(identifier);
          } else {
            return identifier;
          }
        })
        .join("."),
      false,
    );
  }

  toString(): string {
    if (this.quoted) {
      return `"${this.value.replace(/"/g, '""')}"`;
    }
    return this.value;
  }

  /**
   * The identifier's value without quoting or escaping — what Postgres would
   * report as the name itself. Callers that need to inspect the name rather
   * than emit it should read this instead of unpicking {@link toString}.
   */
  unquoted(): string {
    return this.value;
  }

  toJSON(): string {
    return this.toString();
  }

  // Every keyword that's not explicitly marked as
  // unreserved in src/include/parser/kwlist.h
  private static readonly reservedKeywords = new Set([
    "all",
    "analyse",
    "analyze",
    "and",
    "any",
    "array",
    "as",
    "asc",
    "asymmetric",
    "authorization",
    "between",
    "bigint",
    "binary",
    "bit",
    "boolean",
    "both",
    "case",
    "cast",
    "char",
    "character",
    "check",
    "coalesce",
    "collate",
    "collation",
    "column",
    "concurrently",
    "constraint",
    "create",
    "cross",
    "current_catalog",
    "current_date",
    "current_role",
    "current_schema",
    "current_time",
    "current_timestamp",
    "current_user",
    "dec",
    "decimal",
    "default",
    "deferrable",
    "desc",
    "distinct",
    "do",
    "else",
    "end",
    "except",
    "exists",
    "extract",
    "false",
    "fetch",
    "float",
    "for",
    "foreign",
    "freeze",
    "from",
    "full",
    "grant",
    "greatest",
    "group",
    "grouping",
    "having",
    "ilike",
    "in",
    "initially",
    "inner",
    "inout",
    "int",
    "integer",
    "intersect",
    "interval",
    "into",
    "is",
    "isnull",
    "join",
    "json",
    "json_array",
    "json_arrayagg",
    "json_exists",
    "json_object",
    "json_objectagg",
    "json_query",
    "json_scalar",
    "json_serialize",
    "json_table",
    "json_value",
    "lateral",
    "leading",
    "least",
    "left",
    "like",
    "limit",
    "localtime",
    "localtimestamp",
    "merge_action",
    "national",
    "natural",
    "nchar",
    "none",
    "normalize",
    "not",
    "notnull",
    "null",
    "nullif",
    "numeric",
    "offset",
    "on",
    "only",
    "or",
    "order",
    "out",
    "outer",
    "overlaps",
    "overlay",
    "placing",
    "position",
    "precision",
    "primary",
    "real",
    "references",
    "returning",
    "right",
    "row",
    "select",
    "session_user",
    "setof",
    "similar",
    "smallint",
    "some",
    "substring",
    "symmetric",
    "system_user",
    "table",
    "tablesample",
    "then",
    "time",
    "timestamp",
    "to",
    "trailing",
    "treat",
    "trim",
    "true",
    "union",
    "unique",
    "user",
    "using",
    "values",
    "varchar",
    "variadic",
    "verbose",
    "when",
    "where",
    "window",
    "with",
    "xmlattributes",
    "xmlconcat",
    "xmlelement",
    "xmlexists",
    "xmlforest",
    "xmlnamespaces",
    "xmlparse",
    "xmlpi",
    "xmlroot",
    "xmlserialize",
    "xmltable",
  ]);
}
