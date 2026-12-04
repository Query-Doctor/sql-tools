import { expect, test } from "vitest";
import { PgIdentifier } from "./ident.js";

test("does not quote identifiers that are valid", () => {
  const identifier = PgIdentifier.fromString("my_table");
  expect(identifier.toString()).toBe("my_table");
});

test("quotes identifiers that are invalid", () => {
  const identifier = PgIdentifier.fromString("my-table");
  expect(identifier.toString()).toBe('"my-table"');
});

test("quotes identifiers that are reserved keywords", () => {
  const identifier = PgIdentifier.fromString("select");
  expect(identifier.toString()).toBe('"select"');
});

test("quotes only the parts that are not valid", () => {
  const identifier = PgIdentifier.fromParts("public", "column_&_name");
  expect(identifier.toString()).toBe('public."column_&_name"');
});

test("quotes schemas that use reserved keywords", () => {
  const identifier = PgIdentifier.fromParts("constraint", "column", "test");
  expect(identifier.toString()).toBe('"constraint"."column".test');
});

test("detects reserved keywords", () => {
  expect(PgIdentifier.fromString("between").toString()).toBe('"between"');
  expect(PgIdentifier.fromString("cross").toString()).toBe('"cross"');
  expect(PgIdentifier.fromString("inner").toString()).toBe('"inner"');
});

test("retains quotes on already-quoted identifiers", () => {
  const identifier = PgIdentifier.fromString('"my-table"');
  expect(identifier.toString()).toBe('"my-table"');
});

test("strips unnecessary quotes from already-quoted identifiers", () => {
  expect(PgIdentifier.fromString('"hello"').toString()).toBe("hello");
  expect(PgIdentifier.fromString('"time"').toString()).toBe('"time"');
});

test("quotes identifiers with uppercase letters", () => {
  expect(PgIdentifier.fromString("createdAt").toString()).toBe('"createdAt"');
  expect(PgIdentifier.fromString('"createdAt"').toString()).toBe('"createdAt"');
  expect(PgIdentifier.fromString("Project").toString()).toBe('"Project"');
});

test("unquoted() returns the name itself, whatever toString() would quote", () => {
  expect(PgIdentifier.fromString("email").unquoted()).toBe("email");
  expect(PgIdentifier.fromString("order").unquoted()).toBe("order");
  expect(PgIdentifier.fromString('"createdAt"').unquoted()).toBe("createdAt");
  expect(PgIdentifier.fromString("lower(email)").unquoted()).toBe(
    "lower(email)",
  );
});
