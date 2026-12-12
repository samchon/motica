import assert from "node:assert/strict";
import { test } from "vitest";
import { admitDriveOrder } from "./ordered";

test("admits an instant after the one before it, equal only when not strict", () => {
  assert.ok(admitDriveOrder("until", 0.2, 0.3, true).success);
  assert.ok(admitDriveOrder("until", 0.2, 0.2, false).success);
  const touching: ReturnType<typeof admitDriveOrder> = admitDriveOrder("until", 0.2, 0.2, true);
  assert.ok(!touching.success);
  const contact: (typeof touching.errors)[number] | undefined = touching.errors[0];
  assert.ok(contact?.path === "until" && contact.feasible?.kind === "range");
  assert.equal(contact.feasible.minimum, 0.2);
  assert.equal(contact.feasible.open, "minimum");
  const early: ReturnType<typeof admitDriveOrder> = admitDriveOrder("at", 0.5, 0.4, false);
  assert.ok(!early.success);
  const limit: (typeof early.errors)[number]["feasible"] = early.errors[0]?.feasible;
  assert.ok(limit?.kind === "range" && !("open" in limit));
});
