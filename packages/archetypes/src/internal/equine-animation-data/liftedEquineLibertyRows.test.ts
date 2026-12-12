import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { radiusEquineBar } from "../equine-body-placement/radiusEquineBar";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { curlQuadrupedTail } from "../quadruped-anatomy/curlQuadrupedTail";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import { barEquineLibertyRows } from "./barEquineLibertyRows";
import { liftedEquineLibertyRows } from "./liftedEquineLibertyRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("liftedEquineLibertyRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 35));
  const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const still = { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } };
  const last = horse.parts.find((part: IAutoMovieModelPart): boolean => part.id === "tailTip");
  assert.ok(last !== undefined && last.geometry.type === "primitive" && last.geometry.shape.type === "capsule");
  const radius: number = radiusEquineBar(last);
  const length: number = last.geometry.shape.height;
  // The chain's tip: the last caudal bar's far end.
  const tip = barEquineLibertyRows(last)[1];
  assert.ok(tip !== undefined);
  const frames = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES)(horse);

  /** The lowest point of the tip once the consumer's own curl turns the chain by `degrees` about the lateral axis. */
  function curledTip(degrees: number): number {
    const curled: readonly IAutoMovieTransform[] = curlQuadrupedTail(
      frames,
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(degrees),
    );
    const end: IAutoMovieTransform = curled[AutoMovieArchetypeQuadrupedBody.TAIL.length - 1]!;
    return AutoMovieEngineVector3.add(end.translation, AutoMovieEngineQuaternion.rotateVector(end.rotation, { x: 0, y: length, z: 0 })).y - radius;
  }

  test("leaves a tail whose tip clears the floor unturned", (): void => {
    assert.equal(liftedEquineLibertyRows(horse, still, still, forward, tip.y - radius - 0.1), 0);
  });

  test("curls the chain until its tip rests on the floor, by the least turn", (): void => {
    const floor: number = tip.y - radius + 0.05;
    const degrees: number = liftedEquineLibertyRows(horse, still, still, forward, floor);
    assert.ok(Math.abs(curledTip(degrees) - floor) <= 1e-9, `tip ${curledTip(degrees)} on ${floor}`);
    // Any lesser turn the same way leaves the tip under the floor.
    for (const share of [0.25, 0.5, 0.75, 0.99]) assert.ok(curledTip(degrees * share) < floor, `share ${share}`);
  });

  test("depends only on the trunk's change of motion", (): void => {
    const floor: number = tip.y - radius + 0.05;
    const moved = { rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(30), translation: { x: 1, y: 0.2, z: -3 } };
    assert.ok(Math.abs(liftedEquineLibertyRows(horse, moved, moved, forward, floor) - liftedEquineLibertyRows(horse, still, still, forward, floor)) <= 1e-9);
  });

  test("follows the trunk lowered onto a floor lowered with it", (): void => {
    const floor: number = tip.y - radius + 0.05;
    const lowered = { ...still, translation: { x: 0, y: -0.3, z: 0 } };
    assert.ok(Math.abs(liftedEquineLibertyRows(horse, still, lowered, forward, floor - 0.3) - liftedEquineLibertyRows(horse, still, still, forward, floor)) <= 1e-9);
  });

  test("refuses a floor the curled tip cannot reach", (): void => {
    assert.throws(() => liftedEquineLibertyRows(horse, still, still, forward, tip.y + 10), RangeError);
  });
});
