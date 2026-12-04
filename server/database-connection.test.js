import assert from "node:assert/strict";
import test from "node:test";
import { normalizePostgresConnectionString } from "./database-connection.js";

test("normalizes legacy PostgreSQL SSL modes to explicit full verification", () => {
  for (const sslMode of ["prefer", "require", "verify-ca"]) {
    const connectionString = `postgres://user:password@db.example/app?sslmode=${sslMode}&application_name=tgf`;
    const normalized = new URL(normalizePostgresConnectionString(connectionString));

    assert.equal(normalized.searchParams.get("sslmode"), "verify-full");
    assert.equal(normalized.searchParams.get("application_name"), "tgf");
  }
});

test("leaves explicit SSL modes and missing connection strings unchanged", () => {
  for (const sslMode of ["verify-full", "disable", "no-verify"]) {
    const connectionString = `postgres://user:password@db.example/app?sslmode=${sslMode}`;
    assert.equal(normalizePostgresConnectionString(connectionString), connectionString);
  }

  assert.equal(normalizePostgresConnectionString(undefined), undefined);
});
