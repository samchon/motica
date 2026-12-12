import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { DOG_RECIPE_UNITS } from "../quadruped-anatomy/DOG_RECIPE_UNITS";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { planQuadrupedEquipmentYoke } from "./planQuadrupedEquipmentYoke";
import { prepareQuadrupedEquipmentPlan } from "./prepareQuadrupedEquipmentPlan";

// The neck runs (0, 0.6, 0.8) from its root, length 1, under a 1.5 m back.
const RIG: Parameters<typeof planQuadrupedEquipmentYoke>[1] = {
  neck: { x: 0, y: 1, z: 0.9 },
  poll: { x: 0, y: 1.6, z: 1.7 },
  neckRadius: 0.12,
  back: 1.5,
};

const HOOK: AutoMovieArchetypeQuadrupedEquipment.IHook = { radius: 0.01, opening: 0.06, depth: 0.08 };

const YOKE: AutoMovieArchetypeQuadrupedEquipment.IYoke = { width: 0.8, radius: 0.04, neckAt: 0.5, clearance: 0.01, hook: HOOK };

function planYoke(yoke: AutoMovieArchetypeQuadrupedEquipment.IYoke, rig: typeof RIG = RIG): IQuadrupedEquipmentPlan {
  const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox");
  planQuadrupedEquipmentYoke(plan, rig, yoke);
  return plan;
}

function parts(yoke: AutoMovieArchetypeQuadrupedEquipment.IYoke, rig: typeof RIG = RIG): IAutoMovieModelPart[] {
  const plan: IQuadrupedEquipmentPlan = planYoke(yoke, rig);
  assert.deepEqual(plan.findings, []);
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeQuadrupedEquipment.Affordance, AutoMovieArchetypeQuadrupedBody.Dimension>({
    material: "wood",
    name: "equipment",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension>("equipment", DOG_RECIPE_UNITS, undefined),
  });
  plan.emit(builder);
  return builder.build(10).parts;
}

function at(list: readonly IAutoMovieModelPart[], id: string): IAutoMovieVector3 {
  const part: IAutoMovieModelPart | undefined = list.find((candidate: IAutoMovieModelPart): boolean => candidate.id === id);
  assert.ok(part !== undefined, id);
  const transform: IAutoMovieModelPart["transform"] = part.transform;
  assert.ok(transform !== undefined && transform !== null, `${id} is placed`);
  return transform.translation;
}

function assertRefused(plan: IQuadrupedEquipmentPlan, axis: string): void {
  const error: IAutoMovieArchetypeError | undefined = plan.findings[0];
  assert.ok(isArchetypeError(error) && error.archetype === "ox" && error.axis === axis);
}

describe("planQuadrupedEquipmentYoke", (): void => {
  test("lifts the beam over the neck far enough for its hitch to clear the slope", (): void => {
    const list: IAutoMovieModelPart[] = parts(YOKE);
    // The station (0, 1.3, 1.3) rises by the neck radius, clearance and the
    // hitch's forward reach 0.14 m up the 0.6 slope, over the 0.8 run, plus
    // the beam radius.
    const beam: IAutoMovieVector3 = at(list, "yoke-beam");
    assert.ok(Math.abs(beam.y - (1.3 + (0.12 + 0.01 + 0.6 * 0.14) / 0.8 + 0.04)) <= 1e-12);
    assert.equal(beam.x, 0);
    assert.ok(Math.abs(beam.z - 1.3) <= 1e-12);
    for (const id of ["yoke-hitch-link", "yoke-hitch-base", "yoke-bearing", "yoke-bearing-link"]) at(list, id);
  });

  test("keeps the beam above the back where the back stands higher", (): void => {
    const beam: IAutoMovieVector3 = at(parts(YOKE, { ...RIG, back: 1.7 }), "yoke-beam");
    assert.ok(Math.abs(beam.y - (1.7 + 0.04 + 0.01)) <= 1e-12);
  });

  test("refuses a yoke the neck cannot carry", (): void => {
    assertRefused(planYoke({ ...YOKE, width: 0.33 }), "yoke.width");
    assertRefused(planYoke({ ...YOKE, neckAt: 0.06 }), "yoke.neckAt");
    assertRefused(planYoke({ ...YOKE, neckAt: 1.01 }), "yoke.neckAt");
    assertRefused(planYoke({ ...YOKE, hook: { ...HOOK, radius: 0.05 } }), "yoke.hook.radius");
    assertRefused(planYoke(YOKE, { ...RIG, poll: { ...RIG.poll, x: 0.01 } }), "rig.neckAxis");
    assertRefused(planYoke(YOKE, { ...RIG, poll: { ...RIG.poll, z: RIG.neck.z } }), "rig.neckAxis");
  });
});
