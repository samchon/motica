import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { DOG_RECIPE_UNITS } from "../quadruped-anatomy/DOG_RECIPE_UNITS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { prepareQuadrupedEquipmentArchetype } from "./prepareQuadrupedEquipmentArchetype";

// The neck runs (0, 0.6, 0.8) from its root, length 1; the barrel's axis lies
// 0.25 m below a 1.5 m back.
const RIG: Parameters<typeof prepareQuadrupedEquipmentArchetype>[0] = {
  neck: { x: 0, y: 1, z: 0.9 },
  poll: { x: 0, y: 1.6, z: 1.7 },
  neckRadius: 0.12,
  back: 1.5,
  trunk: 1,
  barrel: { halfWidth: 0.3, halfDepth: 0.25 },
};

const HOOK: AutoMovieArchetypeQuadrupedEquipment.IHook = { radius: 0.01, opening: 0.06, depth: 0.08 };

const YOKE: AutoMovieArchetypeQuadrupedEquipment.IYoke = { width: 0.8, radius: 0.04, neckAt: 0.5, clearance: 0.01, hook: HOOK };

const PACK: AutoMovieArchetypeQuadrupedEquipment.IPack = { length: 0.6, width: 0.3, thickness: 0.06, railRadius: 0.02, clearance: 0.005, hook: HOOK };

function ids(params: AutoMovieArchetypeQuadrupedEquipment.IParams): string[] {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeQuadrupedEquipment.Affordance, AutoMovieArchetypeQuadrupedBody.Dimension>({
    material: "wood",
    name: "equipment",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension>("equipment", DOG_RECIPE_UNITS, undefined),
  });
  requireArchetypeFixture(prepareQuadrupedEquipmentArchetype(RIG, params, "ox")).emit(builder);
  return builder.build(10).parts.map((part: IAutoMovieModelPart): string => part.id);
}

describe("prepareQuadrupedEquipmentArchetype", (): void => {
  test("reports each invalid body radius and an independent yoke defect without an emittable plan", (): void => {
    const prepared: ReturnType<typeof prepareQuadrupedEquipmentArchetype> =
      prepareQuadrupedEquipmentArchetype(RIG, { yoke: { ...YOKE, width: 0 } }, "ox", [
        { id: "first", centre: RIG.neck, radius: 0 },
        { id: "second", centre: RIG.poll, radius: -0.05 },
      ]);
    assert.ok(!prepared.success);
    assert.equal(prepared.value, null);
    assert.deepEqual(prepared.errors.map((error: IAutoMovieArchetypeError): string => error.axis), [
      "spheres[0].radius", "spheres[1].radius", "yoke.width",
    ]);
    assert.equal(prepared.errors[1]!.value, -0.05);
    for (const error of prepared.errors) {
      assert.equal(error.archetype, "ox");
      assert.equal(error.kind, "parameter");
      assert.equal(error.severity, "error");
    }
  });

  test("plans only the equipment the parameters name", (): void => {
    const yoke: string[] = ids({ yoke: YOKE });
    const pack: string[] = ids({ pack: PACK });
    assert.ok(yoke.length > 0 && yoke.every((id: string): boolean => id.startsWith("yoke-")), yoke.join());
    assert.ok(pack.length > 0 && pack.every((id: string): boolean => id.startsWith("pack-")), pack.join());
    assert.deepEqual(ids({ yoke: YOKE, pack: PACK }), [...yoke, ...pack]);
  });
});
