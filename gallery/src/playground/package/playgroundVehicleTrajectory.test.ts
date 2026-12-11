import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { SCENES } from "../../scenes/SCENES";
import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { playgroundVehicleTrajectory } from "./playgroundVehicleTrajectory";
import { playgroundWaterLaw } from "./playgroundWaterLaw";

/**
 * Every scene object given a trajectory names a producer the playground rides.
 *
 * The registry shows a trajectory's expression and the playground builds its
 * ride from two tables kept by producer. A scene that gives a trajectory to a
 * producer missing from either crashed only in the bake, as street-carriage's
 * carriage did, while every unit suite passed.
 *
 * Scenarios:
 *
 * 1. The catalog gives at least one object a trajectory, so an emptied scan
 *    cannot pass.
 * 2. Each such object's producer has a displayed trajectory expression, and
 *    its trajectory builds on the object's rest model.
 *
 */
describe("playgroundVehicleTrajectory", (): void => {
  test("rides every producer a scene gives a trajectory", (): void => {
    const failures: string[] = [];
    let ridden: number = 0;
    for (const scene of SCENES) {
      const composition: IPlaygroundComposition | null = scene.composition;
      if (composition === null) continue;
      const oceans: ReturnType<typeof playgroundWaterLaw.oceans> =
        playgroundWaterLaw.oceans(composition);
      assert(oceans.success);
      for (const object of composition.objects ?? []) {
        if (object.trajectory === undefined) continue;
        ++ridden;
        const at: string = `${scene.id} ${object.subject} (${object.producer})`;
        try {
          ArchetypeRegistry.trajectoryExpression(object.producer);
          const ride: ReturnType<typeof playgroundVehicleTrajectory> =
            playgroundVehicleTrajectory(object, SceneArchetype.model(object), oceans.value);
          if (!ride.success) failures.push(`${at}: ${JSON.stringify(ride.errors)}`);
          else assert.notEqual(ride.value, null, "no trajectory was built");
        } catch (error: unknown) {
          failures.push(`${at}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }
    assert.ok(ridden > 0, "the catalog rides at least one object");
    assert.deepEqual(failures, []);
  });
});
