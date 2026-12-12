import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import { curlQuadrupedTail } from "./curlQuadrupedTail";

/** A straight tail of three 0.2 m bars hanging back and down 30 degrees from the dock at (0, 1, -0.5), each frame at its bar's base. */
function hanging(): (IAutoMovieTransform | undefined)[] {
  const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-150);
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 1, z: 0 });
  const frames: (IAutoMovieTransform | undefined)[] = [];
  AutoMovieArchetypeQuadrupedBody.TAIL.forEach((bone, k: number): void => {
    frames[QUADRUPED_SKELETON_INDEX[bone]] = {
      translation: AutoMovieEngineVector3.add({ x: 0, y: 1, z: -0.5 }, AutoMovieEngineVector3.scale(along, 0.2 * k)),
      rotation,
      scale: { x: 1, y: 1, z: 1 },
    };
  });
  return frames;
}

/** A frame's bar direction. */
function direction(frame: IAutoMovieTransform): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 0, y: 1, z: 0 });
}

function degrees(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return (AutoMovieEngineVector3.angleBetween(a, b) * 180) / Math.PI;
}

describe("curlQuadrupedTail", (): void => {
  const rest = hanging();
  const restBars: IAutoMovieTransform[] = AutoMovieArchetypeQuadrupedBody.TAIL.map((bone) => rest[QUADRUPED_SKELETON_INDEX[bone]]!);
  // Raised from hanging back and down to standing up and back: 120 degrees, more than one caudal joint's limit.
  const raise = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(120);
  const curled: IAutoMovieTransform[] = curlQuadrupedTail(rest, raise);

  test("turns each caudal joint by an equal share, so the last bar takes the whole turn", (): void => {
    assert.ok(Math.abs(degrees(direction(curled[0]!), direction(restBars[0]!)) - 40) <= 1e-9);
    for (let k = 1; k < curled.length; ++k)
      assert.ok(Math.abs(degrees(direction(curled[k]!), direction(curled[k - 1]!)) - 40) <= 1e-9, `joint ${k}`);
    const whole: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(raise, direction(restBars[2]!));
    assert.ok(AutoMovieEngineVector3.distance(direction(curled[2]!), whole) <= 1e-12);
  });

  test("keeps the dock and joins each bar to the far end of the one before it", (): void => {
    assert.ok(AutoMovieEngineVector3.distance(curled[0]!.translation, restBars[0]!.translation) <= 1e-12);
    for (let k = 1; k < curled.length; ++k) {
      const end: IAutoMovieVector3 = AutoMovieEngineVector3.add(curled[k - 1]!.translation, AutoMovieEngineVector3.scale(direction(curled[k - 1]!), 0.2));
      assert.ok(AutoMovieEngineVector3.distance(curled[k]!.translation, end) <= 1e-12, `bar ${k}`);
    }
  });

  test("refuses a tail missing a caudal frame", (): void => {
    const missing = hanging();
    missing[QUADRUPED_SKELETON_INDEX.tailMiddle] = undefined;
    assert.throws((): unknown => curlQuadrupedTail(missing, raise), RangeError);
  });
});
