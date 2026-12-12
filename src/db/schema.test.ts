import assert from "node:assert/strict";
import { test } from "node:test";
import { getTableColumns } from "drizzle-orm";
import { ALL_FACTS } from "../lib/facts";
import { reviews } from "./schema";

// Every question in facts.ts needs a matching column in `reviews`, of the right kind.
test("every fact has a reviews column of the right type", () => {
  const columns = getTableColumns(reviews);
  const expected = { yesNo: "PgBoolean", count: "PgInteger", pick: "PgText" } as const;

  for (const fact of ALL_FACTS) {
    const column = columns[fact.key as keyof typeof columns];
    assert.ok(column, `reviews has no column for "${fact.key}"`);
    assert.equal(column.columnType, expected[fact.kind], `"${fact.key}" should be ${expected[fact.kind]}`);
    assert.equal(column.notNull, false, `"${fact.key}" must allow blanks (skipped questions)`);
  }

  const factColumns = Object.keys(columns).filter((key) => !["id", "placeId", "userId", "createdAt"].includes(key));
  assert.equal(factColumns.length, ALL_FACTS.length, "reviews has a column that isn't a question in facts.ts");
});
