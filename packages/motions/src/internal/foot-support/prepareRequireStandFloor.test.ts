import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionHumanBody } from "../test/human/motionHumanBody";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import { prepareRequireStandFloor } from "./prepareRequireStandFloor";

const grounded: IAutoMovieMotionHumanActionContext = motionActionContext(motionHumanBody("m-average"), {});
const airborne: IAutoMovieMotionHumanActionContext = {
  ...grounded,
  entry: {
    ...grounded.entry,
    feet: {
      left: { ...grounded.entry.feet.left, planted: false },
      right: { ...grounded.entry.feet.right, planted: false },
    },
  },
};
const stand: Pick<IHumanStandSettle, "from" | "middle"> = { from: { x: 0, y: 2, z: 0 }, middle: { x: 0, y: 1, z: 0 } };

test("refuses an airborne stand whose settle would fall faster than gravity", (): void => {
  // A minimum-jerk drop of 1 m peaks at (10 / sqrt 3) / d^2 m/s^2: 23 at half a second, 1.4 at two.
  const floor: ReturnType<typeof prepareRequireStandFloor> = prepareRequireStandFloor(airborne, stand);
  const refusal: IAutoMovieMotionError = readMotionFinding(floor(0.5));
  assert.equal(refusal.kind, "base");
  assert.equal(refusal.value, 1);
  requireMotionValue(floor(2));
});

test("admits any settle with a foot planted", (): void => {
  requireMotionValue(prepareRequireStandFloor(grounded, stand)(0.01));
});
