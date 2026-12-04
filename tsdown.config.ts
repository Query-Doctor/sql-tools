import { defineConfig } from "tsdown";

// One output file per entry, so a bundler that imports one subpath never sees
// the others' dependencies.
export default defineConfig({
  entry: [
    "src/deparse.ts",
    "src/fingerprint.ts",
    "src/format.ts",
    "src/ident.ts",
    "src/parse.ts",
    "src/sqlcommenter.ts",
  ],
  format: ["esm", "cjs"],
  target: "es2020",
  sourcemap: true,
  dts: true,
  clean: true,
});
