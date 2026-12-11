import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanPhaseCut } from "./prepareHumanPhaseCut";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("enters at the marker, keeps the stance foot and blends smoothly unless given", (): void => {
  assert.deepEqual(requireMotionValue(prepareHumanPhaseCut({ target: "run", marker: "leftHeelStrike" })), {
    target: "run",
    kind: "phase",
    window: "anytime",
    marker: "leftHeelStrike",
    entry: "leftHeelStrike",
    blend: "smooth",
    keep: ["stanceFoot"],
  });
  assert.deepEqual(
    requireMotionValue(prepareHumanPhaseCut({
      target: "any",
      marker: "plant",
      window: { start: 0.25, end: 0.75 },
      blend: 0.1,
      keep: ["guard"],
    })),
    {
      target: "any",
      kind: "phase",
      window: { start: 0.25, end: 0.75 },
      marker: "plant",
      entry: "plant",
      blend: 0.1,
      keep: ["guard"],
    },
  );
});

test("refuses what the row it declares refuses", (): void => {
  for (const [props, axis] of [
    [{ window: { start: 0.9, end: 0.1 } }, "window.end"],
    [{ window: { start: 0, end: 1.5 } }, "window.end"],
    [{ blend: -0.5 }, "blend"],
  ] as const)
    assert.partialDeepStrictEqual(
      readMotionFinding(prepareHumanPhaseCut({ target: "run", marker: "leftHeelStrike", ...props })),
      { kind: "parameter", axis },
    );
});
