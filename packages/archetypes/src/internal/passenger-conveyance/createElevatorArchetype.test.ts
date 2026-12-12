import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createElevatorArchetype } from "./createElevatorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
// ADA Table 407.4.1, centred door: a 42 in door less its 5/8 in tolerance, 80 in wide, 51 in to the front return, 54 in to the door.
const ADA: { door: [number, number]; width: number; returns: number; depth: number } = {
  door: [1.049, 1.065],
  width: 2.03,
  returns: 1.295,
  depth: 1.37,
};
// KONE MonoSpace car heights and door heights, metres; a door stands below its car.
const KONE: { car: [number, number, number, number]; door: [number, number, number, number] } = {
  car: [2.1, 2.2, 2.3, 2.4],
  door: [2.0, 2.1, 2.2, 2.3],
};

test("draws ADA's clear door width and every KONE car and lower door height pair", (): void => {
  assert.deepEqual(
    [
      ...archetypeBandSweep([
        {
          name: "lift car door clear width",
          measure: (seed: number): number =>
            stated(requireArchetypeFixture(createElevatorArchetype({}, seed)).affordance("entrance").width, "entrance width"),
          minimum: ADA.door[0],
          maximum: ADA.door[1],
          source: "ADA Table 407.4.1",
        },
        {
          // ADA 308's 15 to 48 in reach.
          name: "landing call button height",
          measure: (seed: number): number => requireArchetypeFixture(createElevatorArchetype({}, seed)).affordance("call").frame.translation.y,
          minimum: 0.38,
          maximum: 1.22,
          source: "ADA 407.2.1.1 and 308.2.1",
        },
      ]),
      ...archetypeModelSweep([
        {
          name: "lift car and door heights",
          measure: (seed: number): readonly number[] => {
            const car = requireArchetypeFixture(createElevatorArchetype({}, seed));
            return [
              archetypeExtent(car, "y", ["roof"]).low,
              stated(car.affordance("entrance").height, "entrance height"),
            ];
          },
          models: KONE.car.flatMap((car: number): number[][] =>
            KONE.door.filter((door: number): boolean => door < car).map((door: number): number[] => [car, door]),
          ),
          source: "KONE MonoSpace planning guide",
        },
      ]),
    ],
    [],
  );
});

test("lays ADA's inside plan with a clear entrance under the roof", (): void => {
  for (const seed of [0, 8, 21]) {
    const car = requireArchetypeFixture(createElevatorArchetype({}, seed));
    const back: number = archetypeExtent(car, "z", ["back"]).high;
    near(archetypeExtent(car, "x", ["side-left"]).low - archetypeExtent(car, "x", ["side-right"]).high, ADA.width);
    near(archetypeExtent(car, "z", ["leftDoor-leaf"]).low - back, ADA.depth);
    near(archetypeExtent(car, "z", ["return-left"]).low - back, ADA.returns);
    const entrance = car.affordance("entrance");
    const height: number = stated(entrance.height, "entrance height");
    assert.ok(height >= KONE.door[0] - 1e-9 && height <= archetypeExtent(car, "y", ["roof"]).low);
    near(
      archetypeExtent(car, "x", ["return-left"]).low - archetypeExtent(car, "x", ["return-right"]).high,
      stated(entrance.width, "entrance width"),
    );
  }
});

test("slides each leaf by half the clear width from the middle", (): void => {
  for (const seed of [0, 8, 21]) {
    const car = requireArchetypeFixture(createElevatorArchetype({}, seed));
    const half: number = stated(car.affordance("entrance").width, "entrance width") / 2;
    near(archetypeExtent(car, "x", ["leftDoor-leaf"]).low, archetypeExtent(car, "x", ["rightDoor-leaf"]).high);
    const open = requireArchetypeFixture(car.articulate({
      leftDoor: stated(car.affordance("leftDoor").travel, "left travel"),
      rightDoor: stated(car.affordance("rightDoor").travel, "right travel"),
    }));
    near(archetypeExtent(open, "x", ["leftDoor-leaf"]).low, half);
    near(archetypeExtent(open, "x", ["rightDoor-leaf"]).high, -half);
  }
});

test("puts the call button on the +X front return's landing face", (): void => {
  const lift = requireArchetypeFixture(createElevatorArchetype({}, 4));
  const at = lift.affordance("call").frame.translation;
  assert.ok(at.x > stated(lift.affordance("entrance").width, "entrance width") / 2);
  assert.ok(at.x < archetypeExtent(lift, "x", ["return-left"]).high);
  assert.ok(at.z > archetypeExtent(lift, "z", ["return-left"]).high - 1e-9);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}

function stated(value: number | undefined, label: string): number {
  assert.ok(value !== undefined, `${label} is stated`);
  return value;
}
