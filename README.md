# @query-doctor/sql-tools

Postgres SQL tools from [Query Doctor](https://querydoctor.com): parse SQL into an AST and back, format it, fingerprint it, read SQLCommenter tags and quote identifiers. Each tool is its own import, so a bundle carries only the tools it uses.

```sh
npm install @query-doctor/sql-tools
```

Runs in Node 20 and later, as ES modules or CommonJS.

## Tools

| Import                                 | Exports                                                                           | Loads                             |
| -------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------- |
| `@query-doctor/sql-tools/parse`        | `parse`, `fingerprint`, `normalize`, `scan`, their `…Sync` variants, `loadModule` | libpg_query as WebAssembly (2 MB) |
| `@query-doctor/sql-tools/deparse`      | `deparse`, `deparseSync`                                                          | pgsql-deparser, no WebAssembly    |
| `@query-doctor/sql-tools/format`       | `formatSql`                                                                       | sql-formatter                     |
| `@query-doctor/sql-tools/sqlcommenter` | `extractSqlcommenter`                                                             | nothing                           |
| `@query-doctor/sql-tools/ident`        | `PgIdentifier`                                                                    | nothing                           |

### Parse and deparse

```ts
import { deparse } from "@query-doctor/sql-tools/deparse";
import { parse, fingerprint, normalize } from "@query-doctor/sql-tools/parse";

const ast = await parse("select a, b from t where id in (1,2)");
await deparse(ast); // "SELECT a, b FROM t WHERE id IN (1, 2)"

await normalize("select * from t where id = 42"); // "select * from t where id = $1"
(await fingerprint("select * from t where id = 1")) ===
  (await fingerprint("SELECT * FROM t WHERE id = 42")); // true
```

`parse` uses libpg_query, which is Postgres's own parser, so it accepts exactly what Postgres 17 accepts. SQL that only Postgres 18 accepts, such as a `VIRTUAL` generated column, is a syntax error. `deparse` drops comments, because the AST does not carry them.

### Format

```ts
import { formatSql } from "@query-doctor/sql-tools/format";

formatSql("select id from users where id = $1");
// "SELECT\n  id\nFROM\n  users\nWHERE\n  id = $1\n"
```

Line endings become `\n` and a leading byte-order mark is kept, so offsets into the output are stable. It throws on SQL it cannot read.

### Read SQLCommenter tags

```ts
import { extractSqlcommenter } from "@query-doctor/sql-tools/sqlcommenter";

extractSqlcommenter("select 1 /*route='%2Forders',db_driver='drizzle'*/");
// {
//   tags: [{ key: "route", value: "/orders" }, { key: "db_driver", value: "drizzle" }],
//   queryWithoutTags: "select 1 ",
// }
```

Only a comment at the end of the query is read as tags. The collapsed `IN` list that `pg_stat_statements` 18 writes stays in the query.

### Quote identifiers

```ts
import { PgIdentifier } from "@query-doctor/sql-tools/ident";

PgIdentifier.fromString("select").toString(); // "\"select\""
PgIdentifier.fromParts("public", "my-table").toString(); // "public.\"my-table\""
```

Quotes the way Postgres's `quote_ident` does: only names that need it.

## Limits

- **`parse` in a browser:** the page fetches `libpg-query.wasm` from its own directory, and bundlers do not emit that file. Copy `node_modules/@libpg-query/parser/wasm/libpg-query.wasm` to where your page is served from.
- **`formatSql` on long queries:** its memory grows faster than its input. An `IN` list of 11 KB used 98 MB of heap, 22 KB used 289 MB and 34 KB used 597 MB.

## License

Apache-2.0
