import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/lib/csv";

test("toCsv quotes commas, quotes and line breaks", () => {
  assert.equal(
    toCsv([["name", "remarks"], ["Priya, S", 'Said "great"\nthen left']]),
    'name,remarks\r\n"Priya, S","Said ""great""\nthen left"\r\n'
  );
});

test("toCsv writes empty cells for null and undefined, and keeps numbers as numbers", () => {
  assert.equal(toCsv([[null, undefined, 0, -3]]), ",,0,-3\r\n");
});

test("toCsv stops text from running as a spreadsheet formula", () => {
  assert.equal(toCsv([["=HYPERLINK(\"x\")", "+91 98", "@me", "-1"]]), `"'=HYPERLINK(""x"")",'+91 98,'@me,'-1\r\n`);
});
