import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieInspectionDrawable } from "@automovie/interface";

import { requireVideoValue } from "../test/requireVideoValue";
import { planCaptureSweep } from "./planCaptureSweep";

describe("planCaptureSweep", (): void => {
  /** A unit-height, unit-depth box spanning `[from, to]` metres on x. */
  function box(path: string, from: number, to: number): IAutoMovieInspectionDrawable {
    return { path, min: { x: from, y: 0, z: 0 }, max: { x: to, y: 1, z: 1 } };
  }

  const DRAWABLES: IAutoMovieInspectionDrawable[] = [
    box("prop", 3.1, 4),
    box("hero/arm", 0, 1),
    box("hero/arm/hand", 1, 2),
    box("hero/leg", 2.5, 3),
  ];

  test("selects each matched unit alone, then with its neighbours", (): void => {
    assert.deepEqual(
      requireVideoValue(planCaptureSweep({ sweep: "hero/*", margin: 0.5 }, { drawables: DRAWABLES })),
      [
        { kind: "alone", unit: "hero/arm", parts: ["hero/arm"] },
        { kind: "neighbours", unit: "hero/arm", parts: ["hero/arm", "hero/leg"] },
        { kind: "alone", unit: "hero/leg", parts: ["hero/leg"] },
        {
          kind: "neighbours",
          unit: "hero/leg",
          parts: ["hero/leg", "prop", "hero/arm/hand"],
        },
      ],
    );
  });

  test("draws a unit without neighbours once", (): void => {
    assert.deepEqual(
      requireVideoValue(planCaptureSweep({ sweep: "leg", margin: 0 }, { drawables: DRAWABLES })),
      [{ kind: "alone", unit: "hero/leg", parts: ["hero/leg"] }],
    );
  });
});
