import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { buildCarRear } from "./buildCarRear";
import { layoutCarBody } from "./layoutCarBody";

/** Every dimension any class's rear reads. */
const BODY: Readonly<Partial<Record<AutoMovieArchetypeCar.Dimension, number>>> = {
  wheelbase: 2.8,
  length: 4.8,
  width: 1.8,
  height: 2,
  seatHeight: 0.27,
  bootSwing: 80,
  sideStep: 0.42,
  loadLength: 2.6,
  sideDoorWidth: 1,
  cargoFloor: 0.55,
  bedLength: 1.8,
  bedFloor: 0.75,
  bedDepth: 0.5,
  bedWidth: 1.5,
};

/** The rear's affordance ids and its first part, for one class. */
function rear(kind: AutoMovieArchetypeCar.Kind): { ids: string[]; first: string | undefined } {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
    id: "car",
    name: "car",
    material: "steel",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
  });
  buildCarRear(builder, layoutCarBody(kind, 1, BODY));
  const car = builder.build(1000);
  return {
    ids: car.affordances.map((affordance: IAutoMovieAffordance): string => affordance.id).sort(),
    first: car.parts.map((part: IAutoMovieModelPart): string => part.id)[0],
  };
}

describe("buildCarRear", (): void => {
  test("gives each class its own rear: a boot, the van's cargo bay, the pickup's bed", (): void => {
    for (const [kind, ids, first] of [
      ["sedan", ["boot", "bootGrip", "load"], "boot"],
      ["hatchback", ["boot", "bootGrip", "load"], "boot"],
      ["van", ["cargo", "cargoLeftDoor", "cargoLeftDoorHandle", "cargoRightDoor", "cargoRightDoorHandle"], "bulkhead"],
      ["pickup", ["bed", "tailgate", "tailgateGrip"], "cab-back"],
    ] satisfies [AutoMovieArchetypeCar.Kind, string[], string][]) {
      const built = rear(kind);
      assert.deepEqual(built.ids, ids, kind);
      assert.equal(built.first, first, kind);
    }
  });
});
