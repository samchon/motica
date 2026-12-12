import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import type { IEquineFlightClockAim } from "../equine-flight/IEquineFlightClockAim";
import { prepareCrossingsQuadrupedPoleSwing } from "./prepareCrossingsQuadrupedPoleSwing";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// 12 m straight along +Z at an even 3 m/s.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
}));

const PASTERN: IAutoMovieModelPart = {
  id: "leftForePastern",
  name: null,
  attachedBone: null,
  material: null,
  transform: null,
  geometry: { type: "primitive", shape: { type: "cylinder", radius: 0.03, height: 0.2 } },
};

/** A straight limb whose 0.2 m terminal bar stands upright on the ground. */
const CHAIN: readonly IAutoMovieVector3[] = [1.2, 0.9, 0.5, 0.2, 0].map((y: number): IAutoMovieVector3 => ({ x: 0.3, y, z: 0.5 }));

function footing(poles: readonly AutoMovieArchetypeQuadrupedFooting.IPole[]): AutoMovieArchetypeQuadrupedFooting.IPlan {
  return {
    swingLift: 0,
    poles,
    surfaceAt: (point: IAutoMovieVector3): AutoMovieArchetypeQuadrupedFooting.ISurface => ({
      point,
      normal: { x: 0, y: 1, z: 0 },
    }),
    landing: (point: IAutoMovieVector3): ReturnType<AutoMovieArchetypeQuadrupedFooting.IPlan["landing"]> => ({
      success: true,
      value: {
        point,
        normal: { x: 0, y: 1, z: 0 },
        surface: "floor",
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        depth: 0,
      },
    }),
    verify: () => ({ success: true, value: null }),
  };
}

/** A pole 0.1 m up across the track at world z, 0.05 m in radius. */
function rail(z: number, x: number = 0): AutoMovieArchetypeQuadrupedFooting.IPole {
  return { id: "rail", from: { x: x - 5, y: 0.1, z }, to: { x: x + 5, y: 0.1, z }, radius: 0.05 };
}

/** The hoof held half a metre ahead of the body origin through the swing. */
function aim(): IEquineFlightClockAim {
  return { z: 0.5 };
}

describe("prepareCrossingsQuadrupedPoleSwing", (): void => {
  test("prepares nothing without a footing or its poles", (): void => {
    assert.equal(prepareCrossingsQuadrupedPoleSwing(undefined, [PASTERN], PLAN.at), undefined);
    assert.equal(prepareCrossingsQuadrupedPoleSwing(footing([]), [PASTERN], PLAN.at), undefined);
  });

  test("needs no apex for a swing that passes no pole", (): void => {
    const crossings = prepareCrossingsQuadrupedPoleSwing(footing([rail(6, 50)]), [PASTERN], PLAN.at);
    assert.equal(crossings?.("leftFore", CHAIN)(aim, 1.5, 2)(), 0);
  });

  test("lifts the bar's foot over the pole's top where the hoof crosses it", (): void => {
    // The hoof runs from z 5 to z 6.5 and crosses the rail at z 6. The bar's
    // foot must rise past 0.1 + 0.08 there, at a rise of at most one.
    const crossings = prepareCrossingsQuadrupedPoleSwing(footing([rail(6)]), [PASTERN], PLAN.at);
    const apex: number | undefined = crossings?.("leftFore", CHAIN)(aim, 1.5, 2)();
    assert.ok(apex !== undefined && apex > 0.17, String(apex));
  });

  test("refuses a limb whose terminal is not a rigid bar", (): void => {
    const crossings = prepareCrossingsQuadrupedPoleSwing(footing([rail(6)]), [PASTERN], PLAN.at);
    assert.throws(() => crossings?.("rightFore", CHAIN), RangeError);
  });
});
