import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeMotorcycle } from "../../vehicles/AutoMovieArchetypeMotorcycle";
import { vehicleMotorcycleArchetype } from "./vehicleMotorcycleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("vehicleMotorcycleArchetype", (): void => {
  const machine = requireArchetypeFixture(AutoMovieArchetypeMotorcycle.create({ kind: "motorcycle" }));
  const sheet = vehicleMotorcycleArchetype(machine);

  test("centres its root between the axles of the drawn wheelbase", (): void => {
    assert.equal(sheet.type, "two-wheel");
    assert.equal(sheet.wheelbase, machine.dimensions.wheelbase);
    assert.equal(sheet.rear, machine.dimensions.wheelbase! / 2);
  });

  test("steers through a fork raked as a road machine's and leans to LEAN", (): void => {
    // Road motorcycles and scooters rake their forks 22 to 32 degrees.
    assert.ok(sheet.caster > 22 && sheet.caster < 32, `${sheet.caster}`);
    assert.equal(sheet.lean, AutoMovieArchetypeMotorcycle.LEAN);
    const scooter = vehicleMotorcycleArchetype(
      requireArchetypeFixture(AutoMovieArchetypeMotorcycle.create({ kind: "scooter", model: "pcx125" })),
    );
    assert.ok(scooter.caster > 22 && scooter.caster < 32, `${scooter.caster}`);
  });
});
