import assert from "node:assert/strict";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createCarArchetype } from "./createCarArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("fits a Transit the requested tyre and records it", (): void => {
  // A tyre's outer diameter: the rim plus twice the section height, metres.
  for (const [tyre, diameter] of [
    ["r16c", 16 * 0.0254 + 2 * 0.215 * 0.65],
    ["r17c", 17 * 0.0254 + 2 * 0.215 * 0.6],
  ] satisfies [NonNullable<AutoMovieArchetypeCar.IVanParams["tyre"]>, number][]) {
    const van = requireArchetypeFixture(createCarArchetype({ kind: "van", model: "transitL1", tyre }, 31));
    assert.equal(van.provenance.models.tyre, tyre);
    const drawn: number | undefined = van.dimensions.wheelDiameter;
    assert.ok(drawn !== undefined, `${tyre} sets the wheel diameter`);
    assert.ok(Math.abs(drawn - diameter) <= 1e-12, tyre);
  }
});

test("stands a sedan's driver seat on its own cushion's front top edge at both Class A heights", (): void => {
  // The seating reference sits 0.0975 m below the cushion's top, over a 0.3 m floor.
  for (const [model, height] of [
    ["corolla", 0.127],
    ["camry", 0.405],
  ] satisfies [NonNullable<AutoMovieArchetypeCar.ISedanParams["model"]>, number][]) {
    const car = requireArchetypeFixture(createCarArchetype({ kind: "sedan", model, seatHeight: height }));
    const cushion = car.shapes().find((shape): boolean => shape.id === "cushion-driver");
    assert.ok(cushion?.kind === "box", `${model} has a driver cushion`);
    const { x, y, z } = cushion.transform.position;
    const half = cushion.halfExtents;
    const seat = car.affordance("driverSeat");
    const at = seat.frame.translation;
    assert.ok(Math.max(Math.abs(at.x - x), Math.abs(at.y - (y + half.y)), Math.abs(at.z - (z + half.z))) <= 1e-9, model);
    assert.ok(Math.abs(at.y - (0.3 + height - 0.0975)) <= 1e-9, model);
    const { width, depth } = seat;
    assert.ok(width !== undefined && depth !== undefined, `${model}'s seat states its size`);
    assert.ok(Math.abs(width - 2 * half.x) <= 1e-9, model);
    assert.ok(Math.abs(depth - 2 * half.z) <= 1e-9, model);
  }
});

/** An inch, metres, and a pound, kilograms, as the sources state their figures. */
const IN: number = 0.0254;
const LB: number = 0.45359237;

/** A tyre's outer diameter from its size: the rim plus twice the width times the aspect ratio, metres. */
function tyre(width: number, aspect: number, rim: number): number {
  return rim * IN + (2 * width * aspect) / 100000;
}

function figures(kind: AutoMovieArchetypeCar.Kind, names: readonly AutoMovieArchetypeCar.Dimension[]): (seed: number) => number[] {
  return (seed: number): number[] => {
    const dimensions = requireArchetypeFixture(createCarArchetype({ kind }, seed)).dimensions;
    return names.map((name): number => dimensions[name]!);
  };
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual} is not ${expected}`);
}

describe("createCarArchetype models", (): void => {
  test("draws each car as one read model whole over 200 seeds", (): void => {
    assert.deepEqual(
      archetypeModelSweep([
        {
          // The Civic Sport and Advance share every figure.
          name: "hatchback",
          measure: figures("hatchback", ["length", "width", "height", "wheelbase", "wheelDiameter", "lockTurns"]),
          models: [
            [4.089, 1.694, 1.526, 2.517, tyre(185, 60, 15), 2.51],
            [4.089, 1.694, 1.526, 2.517, tyre(185, 55, 16), 2.35],
            [4.105, 1.725, 1.526, 2.52, tyre(185, 60, 16), 2.63],
            [4.56, 1.802, 1.408, 2.734, tyre(215, 50, 17), 2.3],
            [4.56, 1.802, 1.408, 2.734, tyre(235, 40, 18), 2.2],
          ],
          source: "Honda UK specification pages",
        },
        {
          name: "sedan",
          measure: figures("sedan", ["width", "wheelbase"]),
          models: [
            [1.78, 2.7],
            [1.84, 2.82],
          ],
          source: "the Toyota Corolla and Camry infoboxes",
        },
        {
          name: "van",
          measure: figures("van", ["length", "wheelbase"]),
          models: [
            [5.05, 3.1],
            [5.45, 3.5],
          ],
          source: "Ford's Transit Custom specification and a dealer's L2 guide",
        },
        {
          name: "pickup",
          measure: figures("pickup", ["height", "mass", "bedFloor"]),
          models: [
            [73.9 * IN, 4203 * LB, 34.0 * IN],
            [74.4 * IN, 4415 * LB, 34.7 * IN],
          ],
          source: "the 2025 Ford Ranger technical specifications, p. 3",
        },
      ]),
      [],
    );
  });

  test("refuses each authored dimension that belongs to the picked model", (): void => {
    const result = AutoMovieArchetypeCar.create({ kind: "hatchback", length: 4.2, width: 2 }, 3);
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map((error) => error.path).sort(), ["$input.length", "$input.width"]);
  });
});

describe("createCarArchetype packaging", (): void => {
  /** Every class at four seeds on both driving sides. */
  const CASES = AutoMovieArchetypeCar.KINDS.flatMap((kind) =>
    (["left", "right"] as const).flatMap((drive) => [0, 3, 7, 12].map((seed) => ({ kind, drive, seed, label: `${kind} ${drive}@${seed}` }))),
  );

  /** SAE J1516's pedal-plane angle from the floor for a seat height H30 in metres. */
  const pedalAngle = (h30: number): number => {
    const z: number = h30 * 100;
    return (78.96 - 0.15 * z - 0.0173 * z * z) * AutoMovieArchetypeUnits.DEGREE;
  };

  /** A van's drawn side step, otherwise the provisional cabin floor. */
  const floorOf = (car: NonNullable<ReturnType<typeof createCarArchetype>["value"]>, kind: AutoMovieArchetypeCar.Kind): number => (kind === "van" ? car.dimensions.sideStep! : AutoMovieArchetypeCar.FLOOR);

  /** The ball of foot under the accelerator plate's 5 mm lift along the sole. */
  const ballOf = (pedal: IAutoMovieTransform, angle: number): IAutoMovieVector3 => ({
    x: pedal.translation.x,
    y: pedal.translation.y - 0.005 * Math.cos(angle),
    z: pedal.translation.z + 0.005 * Math.sin(angle),
  });

  test("lays the accelerator on J1516's pedal plane at the ball of foot, under the right foot of the driver's centreline", (): void => {
    for (const { kind, drive, seed, label } of CASES) {
      const car = requireArchetypeFixture(createCarArchetype({ kind, drive }, seed));
      const angle: number = pedalAngle(car.dimensions.seatHeight!);
      const pedal: IAutoMovieTransform = car.affordance("accelerator").frame;
      const sole: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(pedal, "y");
      close(sole.y, Math.cos(angle), `${label} sole y`);
      close(sole.z, -Math.sin(angle), `${label} sole z`);
      // 203 mm up the pedal plane from the heel point on the floor.
      close(ballOf(pedal, angle).y - floorOf(car, kind), 0.203 * Math.sin(angle), `${label} ball of foot`);
      // SAE J826's 381 mm centreline, feet 254 mm apart (ISO 6549).
      close(pedal.translation.x, (drive === "left" ? 1 : -1) * 0.381 - 0.127, `${label} right foot`);
    }
  });

  test("centres the steering wheel on the driver 550 mm aft of the ball of foot and 646 mm above the heel point", (): void => {
    for (const { kind, drive, seed, label } of CASES) {
      const car = requireArchetypeFixture(createCarArchetype({ kind, drive }, seed));
      const ball: IAutoMovieVector3 = ballOf(car.affordance("accelerator").frame, pedalAngle(car.dimensions.seatHeight!));
      const wheel: IAutoMovieVector3 = car.affordance("wheel").frame.translation;
      close(wheel.x, (drive === "left" ? 1 : -1) * 0.381, `${label} centreline`);
      close(ball.z - wheel.z, 0.55, `${label} L6`);
      close(wheel.y - floorOf(car, kind), 0.646, `${label} H17`);
    }
  });

  test("hangs the front door from the Accord's stations and seats the ball of foot J1516's distance ahead of the seating reference", (): void => {
    for (const { kind, drive, seed, label } of CASES) {
      const car = requireArchetypeFixture(createCarArchetype({ kind, drive }, seed));
      const h30: number = car.dimensions.seatHeight!;
      const floor: number = floorOf(car, kind);
      if (kind !== "van") assert.ok(floor > 0.176 && floor < 0.176 + 0.745, `${label} floor between rocker and belt`);
      const hinge: number = car.affordance("driverDoor").frame.translation.z;
      const aperture = car.affordance("driverAperture");
      const wheelbase: number = car.dimensions.wheelbase!;
      // A van's cab closes at its bulkhead, the load length ahead of its rear doors' 0.04 m panel, on a 958 mm front overhang.
      const pillar: number = kind === "van" ? wheelbase / 2 + 0.958 - car.dimensions.length! + 0.04 + car.dimensions.loadLength! : hinge - 1.155;
      close(wheelbase / 2 - hinge, 0.5786, `${label} hinge behind the axle`);
      close(aperture.width!, hinge - pillar, `${label} opening length`);
      const mm: number = h30 * 1000;
      const ball: IAutoMovieVector3 = ballOf(car.affordance("accelerator").frame, pedalAngle(h30));
      close(ball.z, pillar + 0.262 + (793.7 + 0.903387 * mm - 0.00225518 * mm * mm) / 1000, `${label} tool reference distance`);
      close(aperture.frame.translation.y, floor, `${label} threshold`);
      if (kind !== "pickup") close(floor + aperture.height!, 0.176 + 0.745 + 0.413, `${label} window top`);
    }
  });

  test("seats the rear bench 963 mm behind the driver at the driver's height, the rear opening 904 mm long", (): void => {
    for (const { kind, drive, seed, label } of CASES) {
      if (kind === "van") continue;
      const car = requireArchetypeFixture(createCarArchetype({ kind, drive }, seed));
      const front: IAutoMovieVector3 = car.affordance("driverSeat").frame.translation;
      const rear: IAutoMovieVector3 = car.affordance("rearSeat").frame.translation;
      close(rear.z - front.z, -2.059 + 0.203 + 1.155 - 0.262, `${label} rear seat`);
      close(rear.y, front.y, `${label} rear seat height`);
      if (kind !== "pickup") close(car.affordance("rearLeftAperture").width!, 2.059 - 1.155, `${label} rear opening`);
    }
  });
});
