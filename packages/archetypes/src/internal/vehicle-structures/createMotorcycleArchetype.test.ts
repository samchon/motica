import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMoviePhysicalShape } from "@automovie/interface";

import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createMotorcycleArchetype } from "./createMotorcycleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function box(
  shapes: readonly IAutoMoviePhysicalShape[],
  id: string,
): Extract<IAutoMoviePhysicalShape, { kind: "box" }> {
  const found: IAutoMoviePhysicalShape | undefined = shapes.find(
    (candidate: IAutoMoviePhysicalShape): boolean => candidate.id === id,
  );
  assert.ok(found?.kind === "box", id);
  return found;
}

describe("createMotorcycleArchetype", (): void => {
  test("seats a scooter rider with both feet forward on the floorboard's two sides", (): void => {
    const scooter = requireArchetypeFixture(createMotorcycleArchetype({ kind: "scooter", model: "pcx125" }, 31));
    const seat: IAutoMovieAffordance = scooter.affordance("seat");
    assert.equal(seat.astride, false);
    assert.deepEqual(seat.footrests, { left: "leftFloorboard", right: "rightFloorboard" });
    const left: IAutoMovieAffordance = scooter.affordance("leftFloorboard");
    const right: IAutoMovieAffordance = scooter.affordance("rightFloorboard");
    assert.ok(left.frame.translation.z > seat.frame.translation.z);
    assert.ok(left.frame.translation.x > 0 && right.frame.translation.x < 0);
    // The body stops behind the floorboard, so the space over the board is open.
    const shapes: IAutoMoviePhysicalShape[] = scooter.shapes();
    const body = box(shapes, "body");
    const board = box(shapes, "floorboard");
    assert.ok(
      body.transform.position.z + body.halfExtents.z <=
        board.transform.position.z - board.halfExtents.z,
    );
  });

  test("seats a motorcycle rider astride with a foot on each peg", (): void => {
    const motorcycle = requireArchetypeFixture(createMotorcycleArchetype({ kind: "motorcycle" }, 31));
    const seat: IAutoMovieAffordance = motorcycle.affordance("seat");
    assert.equal(seat.astride, true);
    assert.deepEqual(seat.footrests, { left: "leftFootrest", right: "rightFootrest" });
    // Each peg's inner end stays on the frame's body: the body reaches down
    // to the peg's underside.
    const shapes: IAutoMoviePhysicalShape[] = motorcycle.shapes();
    const body = box(shapes, "body");
    for (const side of ["left", "right"]) {
      const peg: IAutoMoviePhysicalShape | undefined = shapes.find(
        (candidate: IAutoMoviePhysicalShape): boolean => candidate.id === `peg-${side}`,
      );
      assert.ok(peg?.kind === "capsule", side);
      assert.ok(
        body.transform.position.y - body.halfExtents.y <=
          peg.transform.position.y - peg.radius + 1e-12,
        side,
      );    }
  });
});

describe("createMotorcycleArchetype models", (): void => {
  test("draws a motorcycle as the CB500 Hornet or the MT-07 whole and a scooter as the PCX125 over 200 seeds", (): void => {
    const IN: number = 0.0254;
    // A tyre's outer diameter: the rim plus twice the width times the aspect ratio.
    const tyre = (width: number, aspect: number, rim: number): number => rim * IN + (2 * width * aspect) / 100000;
    const figures = (kind: "motorcycle" | "scooter") => (seed: number): number[] => {
      const dimensions = requireArchetypeFixture(createMotorcycleArchetype({ kind }, seed)).dimensions;
      return (["seatHeight", "wheelbase", "width", "frontWheelDiameter", "wheelDiameter", "mass"] as const).map((name): number => dimensions[name]!);
    };
    assert.deepEqual(
      archetypeModelSweep([
        {
          name: "motorcycle",
          measure: figures("motorcycle"),
          models: [
            [0.785, 1.41, 0.8, tyre(120, 70, 17), tyre(160, 60, 17), 191],
            [0.805, 1.4, 0.745, tyre(120, 70, 17), tyre(180, 55, 17), 182],
          ],
          source: "Honda UK's CB500 Hornet page and Yamaha's 2019 MT-07 factsheet",
        },
        { name: "scooter", measure: figures("scooter"), models: [[0.763, 1.315, 0.74, tyre(110, 70, 14), tyre(130, 70, 13), 134]], source: "Honda UK's PCX125 page" },
      ]),
      [],
    );
  });
});
