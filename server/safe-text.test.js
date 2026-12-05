import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../public/safe-text.js", import.meta.url), "utf8");
const [classroom, admin, layout] = await Promise.all([
  readFile(new URL("../public/classroom.js", import.meta.url), "utf8"),
  readFile(new URL("../public/admin.js", import.meta.url), "utf8"),
  readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
]);
const context = { globalThis: {} };
vm.runInNewContext(source, context);
const safeText = context.globalThis.tgfSafeText;

test("removes invalid display values and empty objective labels", () => {
  assert.equal(safeText("undefined"), "");
  assert.equal(safeText("Learning objectives: undefined"), "");
  assert.equal(safeText("A useful lesson\nLearning objectives: null\nApply the steps"), "A useful lesson\nApply the steps");
  assert.equal(safeText("[object Object]"), "");
});

test("normalizes safe arrays and rejects objects and non-finite numbers", () => {
  assert.equal(safeText(["Week 1", null, "Week 2"]), "Week 1, Week 2");
  assert.equal(safeText({ title: "Lesson" }), "");
  assert.equal(safeText(Number.NaN), "");
});

test("loads the shared safeguard before the student, teacher and admin dashboards", () => {
  assert.match(layout, /src="\/safe-text\.js" strategy="beforeInteractive"/);
  assert.match(classroom, /window\.tgfSafeText/);
  assert.match(admin, /window\.tgfSafeText/);
});
