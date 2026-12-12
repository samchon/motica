import assert from "node:assert/strict";
import { test } from "vitest";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { admitGlanceAnchors } from "./admitGlanceAnchors";

const turn = (anchor?: string) => ({ speaker: "a", start: 0, end: 1, ...(anchor === undefined ? {} : { anchor }) });

test("admits turns with distinct anchors or none", (): void => {
  assert.ok(admitGlanceAnchors([turn("x"), turn(), turn("y"), turn()]).success);
});

test("refuses an empty or repeated anchor on the turns' anchor axis", (): void => {
  for (const [turns, value] of [
    [[turn("")], ""],
    [[turn("x"), turn("y"), turn("x")], "x"],
  ] as const) {
    const refusal = readMotionFinding(admitGlanceAnchors(turns));
    assert.equal(refusal.path, "turns.anchor");
    assert.equal(refusal.value, value);
  }
});
