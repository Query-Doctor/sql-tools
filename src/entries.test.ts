import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "vitest";

// libpg_query's Emscripten glue names Node's `fs` and `crypto` on its Node
// path. A browser bundler has to stub them, as Vite does by default.
const NODE_BUILTINS = ["fs", "crypto", "node:fs", "node:crypto"];

/**
 * Bundles a browser module that imports `name` from one entry and returns the
 * npm packages the bundle pulled in, so a test can check that importing one
 * tool does not load another tool's dependencies.
 */
async function packagesBundledFor(
  entry: string,
  name: string,
): Promise<string[]> {
  const result = await build({
    stdin: {
      contents: `export { ${name} } from "./${entry}.ts";`,
      resolveDir: fileURLToPath(new URL(".", import.meta.url)),
      loader: "ts",
    },
    bundle: true,
    write: false,
    metafile: true,
    platform: "browser",
    format: "esm",
    external: NODE_BUILTINS,
    logLevel: "silent",
  });
  const packages = Object.keys(result.metafile.inputs).flatMap((path) => {
    const match = path.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
    return match ? [match[1]] : [];
  });
  return [...new Set(packages)];
}

test("the SQLCommenter reader bundles no package", async () => {
  expect(
    await packagesBundledFor("sqlcommenter", "extractSqlcommenter"),
  ).toEqual([]);
});

test("identifier quoting bundles no package", async () => {
  expect(await packagesBundledFor("ident", "PgIdentifier")).toEqual([]);
});

test("the formatter bundles no parser", async () => {
  const packages = await packagesBundledFor("format", "formatSql");
  expect(packages).toContain("sql-formatter");
  expect(packages).not.toContain("@libpg-query/parser");
  expect(packages).not.toContain("pgsql-deparser");
});

test("the parser bundles no formatter and no deparser", async () => {
  const packages = await packagesBundledFor("parse", "parse");
  expect(packages).toContain("@libpg-query/parser");
  expect(packages).not.toContain("sql-formatter");
  expect(packages).not.toContain("pgsql-deparser");
});

test("the deparser bundles no parser and no formatter", async () => {
  const packages = await packagesBundledFor("deparse", "deparse");
  expect(packages).toContain("pgsql-deparser");
  expect(packages).not.toContain("@libpg-query/parser");
  expect(packages).not.toContain("sql-formatter");
});

test("the normalized fingerprint bundles the deparser but no parser", async () => {
  const packages = await packagesBundledFor(
    "fingerprint",
    "normalizedFingerprint",
  );
  expect(packages).toContain("pgsql-deparser");
  expect(packages).not.toContain("@libpg-query/parser");
  expect(packages).not.toContain("sql-formatter");
});
