/**
 * Postgres's own parser, libpg_query, compiled to WebAssembly: SQL to AST,
 * fingerprints, normalized text and tokens. The grammar is Postgres 17's, so
 * SQL only a newer server accepts is rejected. `@query-doctor/sql-tools/deparse`
 * turns an AST back into SQL without loading the WebAssembly.
 *
 * Importing this module starts loading the WebAssembly. The async functions
 * wait for it; the sync ones need `await loadModule()` first.
 *
 * In a browser, the page fetches `libpg-query.wasm` from its own directory,
 * and a bundler does not emit that file.
 */
export {
  fingerprint,
  fingerprintSync,
  hasSqlDetails,
  loadModule,
  normalize,
  normalizeSync,
  parse,
  parseSync,
  scan,
  scanSync,
} from "@libpg-query/parser";
export type { ParseResult, ScanResult, ScanToken } from "@libpg-query/parser";
