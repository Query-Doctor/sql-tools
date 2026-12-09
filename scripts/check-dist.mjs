// Loads every entry from the built dist the way a consumer does: by package
// name, through the exports map, once as ESM and once as CommonJS. Unit tests
// run against src and cannot catch an exports map that points at the wrong
// file, or a dist that only loads under a bundler.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const checks = {
  "@query-doctor/sql-tools/deparse": (m) => [
    m.deparseNode({
      TypeCast: {
        arg: { ParamRef: { number: 1 } },
        typeName: { names: [{ String: { sval: "int4" } }] },
      },
    }),
    m.deparseSync({
      version: 170007,
      stmts: [
        {
          stmt: {
            SelectStmt: {
              targetList: [
                { ResTarget: { val: { A_Const: { ival: { ival: 1 } } } } },
              ],
              limitOption: "LIMIT_OPTION_DEFAULT",
              op: "SETOP_NONE",
            },
          },
        },
      ],
    }),
  ],
  "@query-doctor/sql-tools/fingerprint": async (m) => {
    const p = await import("@query-doctor/sql-tools/parse");
    return m.normalizedFingerprint(
      await p.parse("select b, a from t"),
      p.fingerprint,
    );
  },
  "@query-doctor/sql-tools/format": (m) => m.formatSql("select 1"),
  "@query-doctor/sql-tools/ident": (m) =>
    m.PgIdentifier.fromString("select").toString(),
  "@query-doctor/sql-tools/parse": async (m) =>
    (await m.parse("select 1")).version,
  "@query-doctor/sql-tools/sqlcommenter": (m) =>
    m.extractSqlcommenter("select 1 /*a='b'*/").tags.length,
};

for (const [specifier, check] of Object.entries(checks)) {
  const esm = await check(await import(specifier));
  const cjs = await check(require(specifier));
  if (JSON.stringify(esm) !== JSON.stringify(cjs)) {
    throw new Error(`${specifier}: ESM gave ${esm}, CommonJS gave ${cjs}`);
  }
  console.log(`${specifier}: ok (${JSON.stringify(esm)})`);
}
