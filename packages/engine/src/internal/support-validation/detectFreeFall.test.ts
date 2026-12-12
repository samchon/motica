import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBody, IAutoMovieDetectFreeFall, IAutoMovieVector3 } from "@automovie/interface";

import { detectFreeFall } from "./detectFreeFall";

const BODY: IAutoMovieBody = { mass: 2, centerOfMass: null };

const FLOOR: IAutoMovieVector3[] = [
  { x: -1, y: 0, z: -1 },
  { x: 1, y: 0, z: -1 },
  { x: 1, y: 0, z: 1 },
];

function props(overrides: Partial<IAutoMovieDetectFreeFall.IProps>): IAutoMovieDetectFreeFall.IProps {
  return {
    body: BODY,
    centerOfMass: { x: 0, y: 2, z: 0 },
    support: [],
    attached: false,
    falling: false,
    ...overrides,
  };
}

describe("detectFreeFall", (): void => {
  test("a supported, attached, already falling or bodiless object is not advised", (): void => {
    for (const quiet of [
      props({ support: FLOOR, centerOfMass: { x: 0.5, y: 2, z: -0.5 } }),
      props({ attached: true }),
      props({ falling: true }),
      props({ body: null }),
    ])
      assert.deepEqual(detectFreeFall(quiet), { validation: { success: true, value: null }, events: [], trajectory: null });
  });

  test("an unsupported body warns at the gravity path and falls along a projectile", (): void => {
    const result = detectFreeFall(props({ node: "vase", fallDuration: 1, fps: 4 }));
    assert.deepEqual(
      result.validation.success ? result.validation.warnings?.map(({ path, expected }) => [path, expected]) : [],
      [["$input.gravity", "object \"vase\" is unsupported and would fall"]],
    );
    assert.deepEqual(result.events.map(({ kind, actor, point }) => [kind, actor, point]), [
      ["fall", "vase", { x: 0, y: 2, z: 0 }],
    ]);
    assert.equal(result.trajectory?.duration, 1);
  });

  test("a center outside the support hull past the margin is unsupported", (): void => {
    const result = detectFreeFall(props({ support: FLOOR, centerOfMass: { x: 3, y: 2, z: 0 }, physicsIntent: "knocked off" }));
    assert.deepEqual([result.events.length, result.trajectory, result.validation], [1, null, { success: true, value: null }]);
  });

  test("a negative margin or a nonpositive fall duration is refused alone", (): void => {
    for (const [overrides, path] of [
      [{ margin: -0.1 }, "$input.margin"],
      [{ fallDuration: 0 }, "$input.fallDuration"],
    ] as const) {
      const result = detectFreeFall(props(overrides));
      assert.deepEqual(
        [result.validation.success ? [] : result.validation.errors.map((v) => v.path), result.events, result.trajectory],
        [[path], [], null],
      );
    }
  });
});
