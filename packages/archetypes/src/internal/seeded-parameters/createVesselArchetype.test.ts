import assert from "node:assert/strict";
import { AutoMovieEnginePhysics, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMoviePhysicalShape, IAutoMovieRigidTransform } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

const IDENTITY: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual} is not ${expected}`);
}

function shape(shapes: readonly IAutoMoviePhysicalShape[], id: string): IAutoMoviePhysicalShape {
  const found: IAutoMoviePhysicalShape | undefined = shapes.find((part) => part.id === id);
  assert.ok(found !== undefined, id);
  return found;
}

describe("createVesselArchetype", (): void => {
  test("supports the whole inside site on the round floor, its centre, edges and corners", (): void => {
    for (const recipe of [
      { kind: "bowl", model: "ikea365" },
      { kind: "bowl", model: "sunnyDay18" },
      { kind: "bowl", model: "sunnyDayCereal" },
      { kind: "ashtray", model: "nachtmann" },
      { kind: "ashtray", model: "harris" },
      { kind: "saucepan" },
      { kind: "stockpot" },
      { kind: "vase" },
      { kind: "vase", diameter: 0.115 },
      { kind: "vase", diameter: 0.16 },
    ] satisfies AutoMovieArchetypeVessel.IParams[])
      for (const seed of [undefined, 31]) {
        const vessel = requireArchetypeFixture(AutoMovieArchetypeVessel.create(recipe, seed));
        const label: string = `${JSON.stringify(recipe)}@${seed}`;
        const inside = vessel.affordance("inside");
        const floor = vessel.parts.find((part) => part.id === "floor");
        assert.ok(floor?.geometry.type === "primitive" && floor.geometry.shape.type === "cylinder", label);
        near(floor.geometry.shape.radius, vessel.dimensions.diameter! / 2, `${label} floor radius`);
        near(inside.frame.translation.y, 0.005, `${label} inside on the floor's top`);
        near(vessel.affordance("rim").frame.translation.y, vessel.dimensions.height!, `${label} rim`);
        assert.equal(inside.materialPart, "floor");
        const distance = AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape(vessel.shapes(), "floor"))(IDENTITY);
        for (const x of [-0.5, 0, 0.5])
          for (const z of [-0.5, 0, 0.5]) {
            const point = AutoMovieArchetypeFrame.point(inside.frame, { x: x * inside.width!, y: 0, z: z * inside.depth! });
            near(distance(point, point), 0, `${label} (${x}, ${z})`);
          }
      }
  });

  test("joins each stockpot grip bar to its wall by two arms inside the pot's outside extent", (): void => {
    for (const seed of [undefined, 31]) {
      const pot = requireArchetypeFixture(AutoMovieArchetypeVessel.create({ kind: "stockpot" }, seed));
      const shapes: IAutoMoviePhysicalShape[] = pot.shapes();
      const bare: IAutoMoviePhysicalShape[] = shapes.filter(({ id }) => !/Handle(?:Front|Back)$/.test(id));
      for (const axis of ["x", "y", "z"] as const) {
        near(archetypeExtent(shapes, axis).low, archetypeExtent(bare, axis).low, `${axis} low`);
        near(archetypeExtent(shapes, axis).high, archetypeExtent(bare, axis).high, `${axis} high`);
      }
      for (const [id, wall, sign] of [
        ["leftHandle", "wallLeft", 1],
        ["rightHandle", "wallRight", -1],
      ] as const) {
        const handle = pot.affordance(id);
        near(handle.length!, 0.1, `${id} length`);
        near(handle.aperture!, 0.025, `${id} aperture`);
        near(handle.frame.translation.x, sign * (pot.dimensions.diameter! / 2 + 0.03), `${id} x`);
        near(handle.frame.translation.y, pot.dimensions.height! - 0.025, `${id} y`);
        near(AutoMovieEngineVector3.distance(AutoMovieArchetypeFrame.axis(handle.frame, "x"), { x: 0, y: 0, z: 1 }), 0, `${id} axis`);
        for (const suffix of ["Front", "Back"]) {
          const arm: IAutoMoviePhysicalShape = shape(shapes, id + suffix);
          for (const other of [shape(shapes, wall), shape(shapes, id)])
            assert.ok(-AutoMovieEnginePhysics.preparePhysicalShapePairDistance(arm, other)(IDENTITY, IDENTITY) > 0.0001, `${arm.id} enters ${other.id}`);
        }
      }
    }
  });
});
