import { qclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { planArchetypeTrajectoryTimed } from "../trajectory/planArchetypeTrajectoryTimed";
import type { IQuadrupedHoofTrackStraightAnchor } from "./IQuadrupedHoofTrackStraightAnchor";
import type { IQuadrupedHoofTrackWorldAnchor } from "./IQuadrupedHoofTrackWorldAnchor";
import { prepareTargetQuadrupedHoofTrack } from "./prepareTargetQuadrupedHoofTrack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const IDENTITY: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

describe("prepareTargetQuadrupedHoofTrack", (): void => {
  // A 1 m/s walk down 10 m: a state at a chosen progress.
  const plan = requireArchetypeFixture(planArchetypeTrajectoryTimed("horse", [
    { time: 0, x: 0, z: 0 },
    { time: 10, x: 0, z: 10 },
  ]));
  const at = (progress: number) => ({ ...plan.at(1), progress });
  // A hoof planted 0.2 m ahead of its hip, covering 0.6 m of travel, then the next one 1.5 m on.
  const planted: IQuadrupedHoofTrackStraightAnchor = { kind: "straight", local: 0.2, progress: 1, travel: 0.6 };
  const next: IQuadrupedHoofTrackStraightAnchor = { kind: "straight", local: 0.25, progress: 2.5, travel: 0.5 };

  test("holds a planted hoof still on the ground while the body travels over it", (): void => {
    const aim = requireArchetypeFixture(prepareTargetQuadrupedHoofTrack(planted, undefined, undefined));
    for (const moved of [0, 0.3, 0.6]) assert.ok(Math.abs(aim(at(1 + moved), 0).z - (0.5 - moved)) <= 1e-12, `${moved} m`);
  });

  test("lifts where the stance released it, lands where the next stance holds it, and swings in the body's frame between", (): void => {
    const aim = requireArchetypeFixture(prepareTargetQuadrupedHoofTrack(planted, next, undefined));
    // Lift-off, 0.6 m on: where the planted hoof's own aim has carried it, 0.5 - 0.6.
    assert.ok(Math.abs(aim(at(1.6), 0).z - -0.1) <= 1e-12);
    // Landing: the next stance's aim at its start, 0.25 + 0.5 / 2.
    assert.ok(Math.abs(aim(at(2.5), 1).z - 0.5) <= 1e-12);
    // Mid-swing the chord weight is whole: the body-frame line from -0.1 to 0.5, halfway.
    assert.ok(Math.abs(aim(at(2.05), 0.5).z - 0.2) <= 1e-12);
    // A weight of zero keeps the ground line, from 1.5 m to 3 m of progress, halfway, less the progress.
    assert.ok(Math.abs(aim(at(2.05), 0.5, 0).z - (2.25 - 2.05)) <= 1e-12);
  });

  test("retains the missing foothold's original finding at either end", (): void => {
    const refusal = createArchetypeError({
      kind: "parameter",
      archetype: "horse",
      axis: "footing",
      value: 3,
      feasible: null,
      reason: "no surface under the hoof",
      fix: "cover the path",
    });
    for (const result of [
      prepareTargetQuadrupedHoofTrack({ kind: "uncovered", errors: [refusal] }, next, undefined),
      prepareTargetQuadrupedHoofTrack(planted, { kind: "uncovered", errors: [refusal] }, undefined),
    ]) {
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.deepEqual(result.errors, [refusal]);
    }
  });

  test("aims a world foothold through the body's placement, with no surface on level ground", (): void => {
    const foothold: IQuadrupedHoofTrackWorldAnchor = {
      kind: "world",
      point: { x: 0.3, y: 0, z: 2.4 },
      rotation: IDENTITY.rotation,
      landed: IDENTITY,
      released: IDENTITY,
      ground: undefined,
    };
    const aim = requireArchetypeFixture(prepareTargetQuadrupedHoofTrack(foothold, undefined, undefined));
    const state = { ...at(2), placement: { ...IDENTITY, translation: { x: 0, y: 0, z: 2 } } };
    const local = aim(state, 0);
    assert.ok(Math.abs((local.x ?? Number.NaN) - 0.3) <= 1e-12 && Math.abs(local.z - 0.4) <= 1e-12);
    assert.equal(local.surface, undefined);
    assert.ok(local.orientation !== undefined && qclose(local.orientation, IDENTITY.rotation, 1e-12));
  });
});
