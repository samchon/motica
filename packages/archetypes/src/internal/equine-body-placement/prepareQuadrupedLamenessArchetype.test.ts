import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMoviePrimitiveShape, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLameness } from "../../animals/AutoMovieArchetypeQuadrupedLameness";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { prepareQuadrupedLamenessArchetype } from "./prepareQuadrupedLamenessArchetype";

function part(id: string, shape: IAutoMoviePrimitiveShape, translation: IAutoMovieVector3): IAutoMovieModelPart {
  return {
    id,
    name: null,
    geometry: { type: "primitive", shape },
    material: null,
    attachedBone: null,
    transform: { translation, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  };
}

const PARTS: readonly IAutoMovieModelPart[] = [
  part("hindquarters", { type: "sphere", radius: 0.3 }, { x: 0, y: 1.2, z: -0.6 }),
  part("neck", { type: "capsule", radius: 0.12, height: 0.6 }, { x: 0, y: 1.3, z: 0.7 }),
  part("head", { type: "capsule", radius: 0.1, height: 0.5 }, { x: 0, y: 1.5, z: 1.1 }),
];
const SHOULDER: IAutoMovieVector3 = { x: 0, y: 1.1, z: 0.5 };
const HIP: IAutoMovieVector3 = { x: 0, y: 1.1, z: -0.6 };
const LIMBS: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>> = {
  leftFore: [SHOULDER],
  rightFore: [SHOULDER],
  leftHind: [HIP],
  rightHind: [HIP],
};
/** The withers at z 0.5 and the hindquarters at z -0.6 put the pivot at (0.5 - 0.55 * 0.6) / 1.55. */
const PIVOT: number = (0.5 + 0.55 * -0.6) / 1.55;
const WALK: readonly AutoMovieArchetypeQuadruped.IRideLeg[] = [{ kind: "straight", length: 10 }];
const TIMING: AutoMovieArchetypeQuadrupedGait.ITiming = { stride: 1.2, deviation: 0, duty: 0.6, hindDuty: 0.5 };
const OFFSETS: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, number>> = {
  leftFore: 0,
  rightFore: 0.5,
  leftHind: 0.75,
  rightHind: 0.25,
};
const STRIDES: Pick<IQuadrupedStridePlanPlan, "landing" | "latest"> = {
  landing: (limb: AutoMovieArchetypeQuadrupedBody.Limb, index: number): number => index + OFFSETS[limb],
  latest: (limb: AutoMovieArchetypeQuadrupedBody.Limb, phase: number): number => Math.floor(phase - OFFSETS[limb]),
};

function prepare(
  lameness: AutoMovieArchetypeQuadrupedLameness.ILameness | undefined,
  legs: readonly AutoMovieArchetypeQuadruped.IRideLeg[] = WALK,
  fallback: AutoMovieArchetypeQuadrupedGait.Gait = "walk",
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedLameness.Offset | undefined> {
  return prepareQuadrupedLamenessArchetype("horse", lameness, legs, fallback, PARTS, LIMBS);
}

describe("prepareQuadrupedLamenessArchetype", (): void => {
  test("prepares nothing for a sound animal", (): void => {
    assert.equal(requireArchetypeFixture(prepare(undefined)), undefined);
  });

  test("nods the lame fore's head up at its mid-stance by the graded asymmetry, with no tilt", (): void => {
    const offset: AutoMovieArchetypeQuadrupedLameness.Offset | undefined = requireArchetypeFixture(prepare({ limb: "rightFore", grade: "moderate" }));
    assert.ok(offset !== undefined);
    // The right fore lands at phase 0.5 and stands 0.6 of a cycle: mid-stance at 0.8.
    const middle: AutoMovieArchetypeQuadrupedLameness.IOffset = offset(STRIDES, 3.8, TIMING);
    const angle: number = (-middle.nod * Math.PI) / 180;
    assert.ok(nclose(Math.hypot(0.5, 0.4) * Math.sin(Math.atan2(0.5, 0.4) + angle), 0.5 + 0.024, 1e-12));
    assert.ok(nclose(middle.tilt.pitch, 0, 0));
    assert.ok(nclose(offset(STRIDES, 3.2, TIMING).nod, 0, 0));
  });

  test("tilts the trunk about the pivot by the graded pelvic drop at the lame hind's mid-stance", (): void => {
    const offset: AutoMovieArchetypeQuadrupedLameness.Offset | undefined = requireArchetypeFixture(prepare({ limb: "leftHind", grade: "mild" }));
    assert.ok(offset !== undefined);
    // The left hind lands at 0.75 and stands half a cycle: mid-stance at 1.0.
    const middle: AutoMovieArchetypeQuadrupedLameness.IOffset = offset(STRIDES, 2, TIMING);
    assert.ok(nclose(middle.tilt.pitch, -Math.asin(0.006 / (PIVOT + 0.6)), 1e-12));
    // The pivot stays put under the tilt.
    const s: number = Math.sin(middle.tilt.pitch);
    const c: number = Math.cos(middle.tilt.pitch);
    assert.ok(nclose(PIVOT * c + middle.tilt.z, PIVOT, 1e-12));
    assert.ok(nclose(PIVOT * s + middle.tilt.y, 0, 1e-12));
    assert.ok(nclose(middle.nod, 0, 0));
    assert.ok(nclose(offset(STRIDES, 2.4, TIMING).tilt.pitch, 0, 0));
  });

  test("adds a compensatory nod on the ipsilateral fore only when asked", (): void => {
    const compensated: AutoMovieArchetypeQuadrupedLameness.Offset | undefined = requireArchetypeFixture(prepare({ limb: "leftHind", grade: "mild", compensation: true }));
    assert.ok(compensated !== undefined);
    // The left fore lands at whole phases: its mid-stance is at 0.3.
    assert.notEqual(compensated(STRIDES, 4.3, TIMING).nod, 0);
    assert.ok(nclose(compensated(STRIDES, 4.8, TIMING).nod, 0, 0));
  });

  test("refuses a gait other than the walk or the trot on any leg", (): void => {
    assertArchetypeRefused(prepare({ limb: "leftFore", grade: "subtle" }, [{ kind: "straight", length: 5, gait: "canter" }]), { axis: "lameness" });
    assertArchetypeRefused(prepare({ limb: "leftFore", grade: "subtle" }, WALK, "gallop"), { axis: "lameness" });
    assert.equal(prepare({ limb: "leftFore", grade: "subtle" }, [{ kind: "straight", length: 5, gait: "trot" }], "gallop").success, true);
  });
});
