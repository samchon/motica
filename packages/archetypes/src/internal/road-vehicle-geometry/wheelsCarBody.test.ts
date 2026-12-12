import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceCouplingTable,
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { layoutCarBody } from "./layoutCarBody";
import { wheelsCarBody } from "./wheelsCarBody";

const WHEELBASE: number = 2.8;
const RADIUS: number = 0.32;
const RATIO: number = 16;
// 2.5 turns lock to lock: 450 degrees of steering wheel each side, 28.125 of road wheel.
const LOCK: number = 450;
const CENTRE: number = LOCK / RATIO;
// 1.8 m wide, each wheel 0.08 m inside the side.
const TRACK: number = 1.64;
// Unequal, so a swapped bump and droop fails.
const BUMP: number = 0.08;
const DROOP: number = 0.06;

function wheels(): {
  parts: readonly IAutoMovieModelPart[];
  affordance: (id: AutoMovieArchetypeCar.Affordance) => IAutoMovieAffordance;
} {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
    id: "car",
    name: "car",
    material: "steel",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
  });
  wheelsCarBody(
    builder,
    layoutCarBody("sedan", 1, {
      wheelbase: WHEELBASE,
      length: 4.8,
      width: 1.8,
      height: 1.45,
      seatHeight: 0.27,
      wheelDiameter: 2 * RADIUS,
      steeringRatio: RATIO,
      lockTurns: 2.5,
      bumpTravel: BUMP,
      droopTravel: DROOP,
    }),
  );
  // The steering wheel the front wheels follow, which the cabin's controls lay.
  builder.affordance({
    id: "wheel",
    kind: "wheel",
    frame: AutoMovieArchetypeFrame.upright(AutoMovieEngineVector3.create(0.381, 0.95, 0.25)),
    extent: null,
    travel: LOCK,
  });
  const car = builder.build(1000);
  return { parts: car.parts, affordance: (id) => car.affordance(id) };
}

/** A road wheel's angle when the axle line's centre aims `centre` degrees, the wheel `offset` metres toward the turn. */
function aim(centre: number, offset: number): number {
  const radius: number = WHEELBASE / Math.tan((centre * Math.PI) / 180);
  return (Math.atan(WHEELBASE / (radius - offset)) * 180) / Math.PI;
}

function near(actual: number, expected: number, tolerance: number = 1e-9): void {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);
}

function table(affordance: IAutoMovieAffordance): IAutoMovieAffordanceCouplingTable {
  const follows = affordance.follows;
  assert.ok(follows !== undefined && follows.type === "table", `${affordance.id} follows a table`);
  return follows;
}

describe("wheelsCarBody", (): void => {
  const { parts, affordance } = wheels();

  test("sets each wheel on the axles a half wheelbase either side of the root, its centre an axle height up", (): void => {
    for (const [id, x, z] of [
      ["frontLeftSpin", 1, 1.4],
      ["frontRightSpin", -1, 1.4],
      ["rearLeftSpin", 1, -1.4],
      ["rearRightSpin", -1, -1.4],
    ] satisfies [AutoMovieArchetypeCar.Affordance, number, number][]) {
      const spin: IAutoMovieAffordance = affordance(id);
      assert.equal(spin.kind, "knob");
      assert.equal(spin.travel, 360);
      near(spin.frame.translation.x, (x * TRACK) / 2);
      near(spin.frame.translation.y, RADIUS);
      near(spin.frame.translation.z, z);
    }
  });

  test("spins each tyre with its hub, the front pair riding their steering and the rear pair their suspension", (): void => {
    for (const [id, name, rides] of [
      ["frontLeftSpin", "front-left", "frontLeftWheel"],
      ["frontRightSpin", "front-right", "frontRightWheel"],
      ["rearLeftSpin", "rear-left", "rearLeftSuspension"],
      ["rearRightSpin", "rear-right", "rearRightSuspension"],
    ] satisfies [AutoMovieArchetypeCar.Affordance, string, string | undefined][]) {
      const spin: IAutoMovieAffordance = affordance(id);
      assert.deepEqual(spin.parts, [`wheel-${name}`, `hub-${name}`]);
      assert.equal(spin.rides, rides);
      for (const part of [`wheel-${name}`, `hub-${name}`])
        assert.ok(parts.some((candidate: IAutoMovieModelPart): boolean => candidate.id === part), part);
    }
  });

  test("turns each front wheel through the inner wheel's Ackermann angle at full lock", (): void => {
    for (const id of ["frontLeftWheel", "frontRightWheel"] satisfies AutoMovieArchetypeCar.Affordance[]) {
      const wheel: IAutoMovieAffordance = affordance(id);
      assert.equal(wheel.kind, "wheel");
      const travel: number | undefined = wheel.travel;
      assert.ok(travel !== undefined, `${id} travels`);
      near(travel, aim(CENTRE, TRACK / 2));
      assert.equal(wheel.rides, id.replace("Wheel", "Suspension"));
    }
  });

  test("carries every wheel on a bounded vertical suspension slider", (): void => {
    for (const [id, x, z] of [
      ["frontLeftSuspension", 1, 1.4],
      ["frontRightSuspension", -1, 1.4],
      ["rearLeftSuspension", 1, -1.4],
      ["rearRightSuspension", -1, -1.4],
    ] satisfies [AutoMovieArchetypeCar.Affordance, number, number][]) {
      const slider: IAutoMovieAffordance = affordance(id);
      assert.equal(slider.kind, "slider");
      assert.equal(slider.travel, BUMP, `${id} bounds its bump travel`);
      assert.equal(slider.reverse, DROOP, `${id} bounds its droop travel`);
      assert.equal(slider.rides, undefined, `${id} rides the chassis`);
      near(slider.frame.translation.x, (x * TRACK) / 2);
      near(slider.frame.translation.y, RADIUS);
      near(slider.frame.translation.z, z);
      const up: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
        slider.frame,
        "x",
      );
      near(up.x, 0, 1e-9);
      near(up.y, 1, 1e-9);
      near(up.z, 0, 1e-9);
    }
  });

  test("tabulates each front wheel against the steering wheel, straight at the middle row", (): void => {
    for (const [id, offset] of [
      ["frontLeftWheel", TRACK / 2],
      ["frontRightWheel", -TRACK / 2],
    ] satisfies [AutoMovieArchetypeCar.Affordance, number][]) {
      const steering: IAutoMovieAffordanceCouplingTable = table(affordance(id));
      assert.equal(steering.id, "wheel");
      // 28.125 degrees of road wheel in one-degree rows: 29 each side of straight.
      assert.equal(steering.table.length, 59);
      const first = steering.table[0];
      const middle = steering.table[29];
      const last = steering.table[58];
      assert.ok(first !== undefined && middle !== undefined && last !== undefined, `${id} rows`);
      assert.deepEqual([first.leader, middle.leader, last.leader], [-LOCK, 0, LOCK]);
      assert.equal(middle.follower, 0);
      // Locked towards the wheel's own side it is the inner wheel; the other way, the outer.
      near(last.follower, aim(CENTRE, offset));
      near(first.follower, -aim(CENTRE, -offset));
      for (let k: number = 1; k < steering.table.length; ++k) {
        const previous = steering.table[k - 1];
        const row = steering.table[k];
        assert.ok(previous !== undefined && row !== undefined, `${id} row ${k}`);
        near(row.leader - previous.leader, LOCK / 29);
        assert.ok(row.follower > previous.follower, `${id} turns monotonically at row ${k}`);
      }
    }
  });
});
