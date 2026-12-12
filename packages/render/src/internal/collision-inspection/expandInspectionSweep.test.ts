import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieInspectionSweepProps } from "@automovie/interface";

import { captureRefusalReason } from "../test/captureRefusalReason";
import { requireVideoValue } from "../test/requireVideoValue";
import { expandInspectionSweep } from "./expandInspectionSweep";

describe("expandInspectionSweep", (): void => {
  type IObject = IAutoMovieInspectionSweepProps["objects"][number];

  /** A unit-height, unit-depth box spanning `[from, to]` metres on x. */
  function box(path: string, from: number, to: number): IObject {
    return { path, min: { x: from, y: 0, z: 0 }, max: { x: to, y: 1, z: 1 } };
  }

  const objects: IObject[] = [
    box("prop", 3.1, 4),
    box("hero/arm", 0, 1),
    box("hero/arm/hand", 1, 2),
    box("hero/leg", 2.5, 3),
  ];

  test("takes each matched subtree's top as a unit holding everything beneath it", (): void => {
    // The hand lies under the matched arm, so the arm unit spans [0, 2] and
    // the leg, 0.5 m away, touches it at exactly the margin. Neighbours keep
    // the objects' order, so the prop comes before the hand.
    assert.deepEqual(requireVideoValue(expandInspectionSweep({ objects, pattern: "hero/*", margin: 0.5 })), [
      { unit: "hero/arm", alone: ["hero/arm"], neighbours: ["hero/leg"] },
      { unit: "hero/leg", alone: ["hero/leg"], neighbours: ["prop", "hero/arm/hand"] },
    ]);
  });

  test("grows only the unit's box by the margin, touching included", (): void => {
    const cases: readonly (readonly [number, string[]])[] = [
      [0, []],
      [0.1, ["prop"]],
    ];
    // The leg ends at 3 and the prop starts at 3.1.
    for (const [margin, neighbours] of cases)
      assert.deepEqual(
        requireVideoValue(expandInspectionSweep({ objects, pattern: "leg", margin })).map((unit) => unit.neighbours),
        [neighbours],
        `margin ${margin}`,
      );
  });

  test("refuses a negative margin, an unordered box and a pattern without a match", (): void => {
    const refusals: readonly (readonly [IAutoMovieInspectionSweepProps, RegExp])[] = [
      [{ objects, pattern: "hero/*", margin: -0.5 }, /margin -0.5 is negative/u],
      [{ objects: [box("flipped", 2, 1)], pattern: "flipped", margin: 0 }, /"flipped" has no ordered box along x/u],
      [{ objects, pattern: "villain", margin: 0 }, /"villain" matches no object/u],
    ];
    for (const [props, message] of refusals)
      assert.match(captureRefusalReason(expandInspectionSweep(props)), message);
  });
});
