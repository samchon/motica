import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieModelPart, IAutoMovieQuaternion, IAutoMovieResult, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { EQUINE_BREATHING_NOSTRILS } from "../quadruped-anatomy/EQUINE_BREATHING_NOSTRILS";
import { widenedEquineBreathing } from "../quadruped-anatomy/widenedEquineBreathing";
import { prepareQuadrupedFootingArchetype } from "./prepareQuadrupedFootingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const PLACEMENT: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } };

/** A level floor over x and z in [-5, 5). */
const FLOOR: AutoMovieArchetypeQuadrupedFooting.IPlane = { id: "floor", origin: { x: 0, y: 0, z: 0 }, x: [-5, 5], z: [-5, 5], slope: { x: 0, z: 0 } };

/** A 0.3 m step over z in [1, 2). */
const STEP: AutoMovieArchetypeQuadrupedFooting.IPlane = { id: "step", origin: { x: 0, y: 0.3, z: 0 }, x: [-5, 5], z: [1, 2], slope: { x: 0, z: 0 } };

/** A ramp rising half a metre per metre along +X over x in [5, 9). */
const RAMP: AutoMovieArchetypeQuadrupedFooting.IPlane = { id: "ramp", origin: { x: 5, y: 0, z: 0 }, x: [5, 9], z: [-5, 5], slope: { x: 0.5, z: 0 } };

function plan(scene: AutoMovieArchetypeQuadrupedFooting.IScene): AutoMovieArchetypeQuadrupedFooting.IPlan {
  const prepared = requireArchetypeFixture(prepareQuadrupedFootingArchetype("horse", scene, false));
  assert(prepared !== undefined);
  return prepared;
}

function refuse<Value>(result: AutoMovieArchetype.IAdmission<Value>): IAutoMovieArchetypeError {
  assert(!result.success);
  assert.equal(result.value, null);
  const error: IAutoMovieArchetypeError | undefined = result.errors[0];
  assert(error !== undefined);
  assert.equal(error.domain, "archetype");
  assert.equal(error.axis, "footing");
  assert.equal(error.path, "$input.footing");
  return error;
}

/** A 0.1 m ball at a model height. */
function ball(y: number): IAutoMovieModelPart {
  return {
    id: "ball",
    name: null,
    material: null,
    attachedBone: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    transform: { translation: { x: 0, y, z: 0 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } },
  };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(actual[axis] - expected[axis]) < 1e-12, `${label} ${axis}: ${actual[axis]}`);
}

describe("prepareQuadrupedFootingArchetype", (): void => {
  test("verifies the same equid solids when the coat has a display joint and the nostrils flare", (): void => {
    const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }));
    const parts: IAutoMovieModelPart[] = horse.parts.map(
      (part: IAutoMovieModelPart): IAutoMovieModelPart =>
        EQUINE_BREATHING_NOSTRILS.includes(part.id)
          ? widenedEquineBreathing(part, 0.5)
          : part,
    );
    const expanded: Pick<typeof horse, "parts" | "convexCells" | "record"> = {
      parts,
      convexCells: horse.convexCells,
      record: horse.record,
    };
    const scene: AutoMovieArchetypeQuadrupedFooting.IScene = { planes: [FLOOR] };
    const prepared = requireArchetypeFixture(
      prepareQuadrupedFootingArchetype("horse", scene, false, horse),
    );
    assert.ok(prepared !== undefined);
    assert(prepared.verify(expanded, PLACEMENT).success);
    assert(plan(scene).verify(expanded, PLACEMENT).success);

    assert.ok(horse.record?.kind === "quadruped");
    const { breathing, ...earlierRecord } = horse.record;
    assert.ok(breathing !== undefined);
    const legacy = { ...expanded, record: earlierRecord, spans: horse.spans };
    const earlier = requireArchetypeFixture(prepareQuadrupedFootingArchetype("horse", scene, false, legacy));
    assert.ok(earlier !== undefined);
    assert(earlier.verify(legacy, PLACEMENT).success);
    assert(plan(scene).verify(legacy, PLACEMENT).success);

    const ribcage: string = breathing.ribcage;
    const displayPart: IAutoMovieModelPart | undefined =
      parts.find((part: IAutoMovieModelPart): boolean => part.id === ribcage);
    assert.ok(displayPart !== undefined);
    assert.equal(refuse(plan(scene).verify({ parts: [displayPart] }, PLACEMENT)).value, ribcage);

    const renamed: IAutoMovieModelPart = { ...ball(1), id: "leftNostril" };
    const scaled: IAutoMovieModelPart = widenedEquineBreathing(renamed, 1);
    assert.throws(
      (): unknown => plan(scene).verify({ parts: [scaled] }, PLACEMENT),
      /Rest requires a rigid part: leftNostril/,
    );
    assert.equal(
      refuse(prepared.verify(expanded, { ...PLACEMENT, scale: { x: 2, y: 2, z: 2 } })).reason,
      "Footing needs a rigid world placement.",
    );
  });

  test("prepares nothing without a scene", (): void => {
    assert.deepEqual(prepareQuadrupedFootingArchetype("horse", undefined, true), { success: true, value: undefined });
  });

  test("refuses each malformed scene on the footing axis", (): void => {
    for (const [label, scene, sliding] of [
      ["a slide stop", { planes: [FLOOR] }, true],
      ["no plane", { planes: [] }, false],
      ["a negative swing lift", { planes: [FLOOR], swingLift: -0.1 }, false],
      ["unordered bounds", { planes: [{ ...FLOOR, x: [5, -5] }] }, false],
      ["a negative sinkage", { planes: [{ ...FLOOR, yield: { material: "sand", depth: -0.1, source: "survey" } }] }, false],
      ["an unsourced sinkage", { planes: [{ ...FLOOR, yield: { material: "sand", depth: 0.1, source: "" } }] }, false],
      ["a repeated name", { planes: [FLOOR, { ...STEP, id: "floor" }] }, false],
      ["an unnamed plane", { planes: [{ ...FLOOR, id: "" }] }, false],
      ["a pointlike pole", { planes: [FLOOR], poles: [{ id: "rail", from: { x: 0, y: 1, z: 0 }, to: { x: 0, y: 1, z: 0 }, radius: 0.05 }] }, false],
      ["a pole without radius", { planes: [FLOOR], poles: [{ id: "rail", from: { x: 0, y: 1, z: 0 }, to: { x: 1, y: 1, z: 0 }, radius: 0 }] }, false],
    ] as const)
      assert.equal(
        refuse(prepareQuadrupedFootingArchetype("horse", scene, sliding)).archetype,
        "horse",
        label,
      );
  });

  test("adds the deepest sinkage to the authored swing lift", (): void => {
    const prepared: AutoMovieArchetypeQuadrupedFooting.IPlan = plan({
      planes: [FLOOR, { ...STEP, yield: { material: "mud", depth: 0.04, source: "survey" } }],
      swingLift: 0.1,
    });
    assert.ok(Math.abs(prepared.swingLift - 0.14) < 1e-12, String(prepared.swingLift));
  });

  test("lands on the highest plane covering the footprint, sunk by its yield", (): void => {
    const prepared: AutoMovieArchetypeQuadrupedFooting.IPlan = plan({ planes: [FLOOR, { ...STEP, yield: { material: "snow", depth: 0.05, source: "survey" } }] });
    const floor = requireArchetypeFixture(prepared.landing({ x: 1, y: 9, z: 0 }, IDENTITY));
    assert.equal(floor.surface, "floor");
    near(floor.point, { x: 1, y: 0, z: 0 }, "floor");
    const step = requireArchetypeFixture(prepared.landing({ x: 1, y: 9, z: 1.5 }, IDENTITY));
    assert.equal(step.surface, "step");
    assert.equal(step.depth, 0.05);
    near(step.point, { x: 1, y: 0.25, z: 1.5 }, "step");
  });

  test("turns the hoof's up onto a slope's normal", (): void => {
    const landing = requireArchetypeFixture(plan({ planes: [RAMP] }).landing({ x: 7, y: 0, z: 0 }, IDENTITY));
    const normal: IAutoMovieVector3 = { x: -0.5 / Math.hypot(0.5, 1), y: 1 / Math.hypot(0.5, 1), z: 0 };
    near(landing.point, { x: 7, y: 1, z: 0 }, "point");
    near(landing.normal, normal, "normal");
    // The turned hoof's up, the rotation applied to +Y, is the normal.
    const { x, y, z, w } = landing.rotation;
    near({ x: 2 * (x * y - w * z), y: 1 - 2 * (x * x + z * z), z: 2 * (y * z + w * x) }, normal, "up");
  });

  test("refuses a landing no plane covers", (): void => {
    const point: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const prepared: AutoMovieArchetypeQuadrupedFooting.IPlan = plan({ planes: [STEP] });
    assert.equal(prepared.surfaceAt(point), undefined);
    const failure: IAutoMovieArchetypeError = refuse(prepared.landing(point, IDENTITY));
    assert.deepEqual(failure.value, point);
    assert.deepEqual(failure.location?.point, point);
  });

  test("gives a seam between two planes to the plane whose half-open interval starts there", (): void => {
    const west: AutoMovieArchetypeQuadrupedFooting.IPlane = { ...FLOOR, id: "west", x: [-1, 0], z: [-1, 1] };
    const east: AutoMovieArchetypeQuadrupedFooting.IPlane = { ...FLOOR, id: "east", x: [0, 1], z: [-1, 1] };
    const prepared: AutoMovieArchetypeQuadrupedFooting.IPlan = plan({ planes: [west, east] });
    assert.deepEqual(
      [0.2, -0.2, 0, 0.2].map((x: number): string => requireArchetypeFixture(prepared.landing({ x, y: 0, z: 0 }, IDENTITY)).surface),
      ["east", "west", "east", "east"],
    );
  });

  test("refuses a sphere entering a plane narrower than its own sampling", (): void => {
    // A 2 mm square patch under a unit sphere centred at (0.5, 0.5, 0.5) lies 0.5 - sqrt(1 - 2 * 0.008^2) m inside it.
    const narrow: AutoMovieArchetypeQuadrupedFooting.IPlane = { ...FLOOR, id: "narrow", x: [0.508, 0.51], z: [0.508, 0.51] };
    const sphere: IAutoMovieModelPart = {
      ...ball(0.5),
      geometry: { type: "primitive", shape: { type: "sphere", radius: 1 } },
      transform: { translation: { x: 0.5, y: 0.5, z: 0.5 }, rotation: IDENTITY, scale: { x: 1, y: 1, z: 1 } },
    };
    assert.equal(refuse(plan({ planes: [narrow] }).verify({ parts: [sphere] }, PLACEMENT)).value, "narrow");
  });

  test("refuses a body part entering a plane or a pole's clearance", (): void => {
    const verify = plan({ planes: [FLOOR], poles: [{ id: "rail", from: { x: -1, y: 1, z: 0 }, to: { x: 1, y: 1, z: 0 }, radius: 0.05 }] }).verify;
    assert(verify({ parts: [ball(0.5)] }, PLACEMENT).success);
    assert.equal(refuse(verify({ parts: [ball(0.05)] }, PLACEMENT)).value, "floor");
    assert.equal(refuse(verify({ parts: [ball(1)] }, PLACEMENT)).value, "rail");
  });
});
