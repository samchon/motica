import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanHand,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { handFacing } from "./handFacing";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const SIDES: readonly AutoMovieHumanSide[] = ["left", "right"];
const FORWARD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const DOWN: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };

/** The rest fingers of a side: straight out of the T-pose, along its own X. */
function out(side: AutoMovieHumanSide): IAutoMovieVector3 {
  return { x: side === "left" ? 1 : -1, y: 0, z: 0 };
}

/** Assert that a rotation carries the rest fingers and the rest palm (down) onto the expected axes. */
function carries(
  side: AutoMovieHumanSide,
  rotation: IAutoMovieQuaternion,
  fingers: IAutoMovieVector3,
  palm: IAutoMovieVector3,
): void {
  for (const [rest, expected] of [
    [out(side), fingers],
    [DOWN, palm],
  ] as const) {
    const actual: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(rotation, rest);
    assert.ok(
      Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < 1e-12,
      `${side}: ${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
    );
  }
}

test("turns the rest hand so the fingers and the palm point the named ways", () => {
  for (const side of SIDES) {
    const cases: [IAutoMovieMotionHumanHand.IFacing, IAutoMovieVector3, IAutoMovieVector3][] = [
      [{ fingers: "forward", palm: "down" }, FORWARD, DOWN],
      [{ fingers: "out", palm: "down" }, out(side), DOWN],
      [{ fingers: "out", palm: "forward" }, out(side), FORWARD],
      [{ fingers: "up", palm: "forward" }, UP, FORWARD],
    ];
    for (const [facing, fingers, palm] of cases)
      carries(side, requireMotionValue(handFacing({ side, facing })), fingers, palm);
  }
});

test("squares a palm named roughly across the fingers against them", () => {
  for (const side of SIDES)
    carries(
      side,
      requireMotionValue(handFacing({
        side,
        facing: {
          fingers: "forward",
          palm: { type: "between", between: ["forward", "down"], share: 0.75 },
        },
      })),
      FORWARD,
      DOWN,
    );
});

test("reports both invalid hand directions before constructing a rotation", (): void => {
  const result: ReturnType<typeof handFacing> = handFacing({
    side: "left",
    facing: {
      fingers: { between: ["up", "down"], share: 0.5 },
      palm: { explicit: { out: 0, up: 0, forward: 1 }, source: " " },
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ path }) => path), [
    "facing.fingers.between",
    "facing.palm.source",
  ]);
});

test("refuses fingers and a palm named along one line", () => {
  for (const side of SIDES)
    for (const facing of [
      { fingers: "up", palm: "down" },
      { fingers: "forward", palm: "forward" },
    ] as const) {
      const result: ReturnType<typeof handFacing> = handFacing({ side, facing });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "parameter");
      assert.equal(result.errors[0]?.axis, "facing");
    }
});
