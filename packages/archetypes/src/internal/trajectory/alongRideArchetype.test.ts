import assert from "node:assert/strict";
import { qclose, vclose } from "@automovie/config";
import { test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { AutoMovieArchetypeWheelchair } from "../../vehicles/AutoMovieArchetypeWheelchair";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { alongRideArchetype } from "./alongRideArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
const OTHER = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 8));
// 20 m straight, 4 m/s throughout.
const TRAJECTORY: AutoMovieArchetypeTrajectory.ITrajectory = {
  start: { x: 1, z: 2, heading: 0 },
  legs: [{ kind: "straight", length: 20 }],
  cruise: 4,
  startSpeed: 4,
  endSpeed: 4,
};
const PLAN: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan(CAR.archetype, TRAJECTORY));
// A 32 degree turn of 14 m radius at 2 m/s throughout.
const TURN: AutoMovieArchetypeTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 12 },
  cruise: 2,
  startSpeed: 2,
  endSpeed: 2,
  legs: [{ kind: "turn", angle: 32, radius: 14 }],
};
const TIMES: readonly number[] = [0, 1, 2.5, PLAN.end];
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

/** Assert a frame stands at a contact's rest frame carried by a placement. */
function carried(frame: IAutoMovieTransform, placement: IAutoMovieTransform, rest: IAutoMovieTransform, what: string): void {
  const at = AutoMovieArchetypeFrame.point(placement, rest.translation);
  close(frame.translation.x, at.x, `${what} x`);
  close(frame.translation.y, at.y, `${what} y`);
  close(frame.translation.z, at.z, `${what} z`);
}

test("rides the planned placement and state, and carries each contact on it", (): void => {
  const ride = requireArchetypeFixture(AutoMovieArchetypeRide.along(CAR, TRAJECTORY));
  close(ride.duration, 5, "20 m at 4 m/s");
  for (const t of TIMES) {
    const state = PLAN.at(t);
    const sample = ride.at(t);
    assert.deepEqual(sample.placement, state.placement, `${t}`);
    assert.deepEqual(sample.trajectory, state, `${t}`);
    assert.equal(sample.archetype, CAR);
    carried(ride.frame("floor", t), state.placement, CAR.affordance("floor").frame, `floor at ${t}`);
  }
});

test("takes a given plan as it is", (): void => {
  const ride = alongRideArchetype(CAR, PLAN);
  assert.equal(ride.plan, PLAN);
  assert.equal(ride.duration, PLAN.end);
});

test("places and frames the posed model where a pose is given, keeping the planned state", (): void => {
  const lift = (placement: IAutoMovieTransform): IAutoMovieTransform => ({
    ...placement,
    translation: { ...placement.translation, y: placement.translation.y + 1 },
  });
  const held: IAutoMovieTransform = { translation: { x: 0, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
  const ride = alongRideArchetype(CAR, PLAN, (state) => ({
    archetype: OTHER,
    placement: lift(state.placement),
    frame: (id) => (id === "floor" ? held : undefined),
  }));
  for (const t of TIMES) {
    const state = PLAN.at(t);
    const sample = ride.at(t);
    assert.deepEqual(sample.placement, lift(state.placement));
    assert.deepEqual(sample.trajectory, state);
    assert.equal(sample.archetype, OTHER);
    carried(ride.frame("floor", t), lift(state.placement), held, `posed floor at ${t}`);
    carried(ride.frame("entrance", t), lift(state.placement), OTHER.affordance("entrance").frame, `posed entrance at ${t}`);
  }
});

test("merges the given instants with the plan's in time order", (): void => {
  const ride = alongRideArchetype(CAR, PLAN, undefined, [
    { time: 4, label: "late" },
    { time: 0.5, label: "early" },
  ]);
  assert.equal(ride.instants.length, PLAN.instants.length + 2);
  for (const [k, instant] of ride.instants.entries()) if (k > 0) assert.ok(instant.time >= (ride.instants[k - 1]?.time ?? Infinity), `${k}`);
  for (const label of ["early", "late"]) assert.ok(ride.instants.some((instant) => "label" in instant && instant.label === label), label);
});

test("reads a narrow contact frame equal to the full posed model's at shuffled, repeated and clamped seconds", (): void => {
  const chair = requireArchetypeFixture(AutoMovieArchetypeWheelchair.create({ kind: "selfPropelled" }));
  const ride = requireArchetypeFixture(AutoMovieArchetypeRide.along(chair, TURN));
  for (const seconds of [1.7, 0.12, 2.61, -1, 0.12, ride.duration + 1]) {
    const full = ride.at(seconds);
    for (const id of ["seat", "leftRim", "rightRim"] satisfies AutoMovieArchetypeWheelchair.Affordance[]) {
      const selected: IAutoMovieTransform = ride.frame(id, seconds);
      const expected: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(full.placement, full.archetype.affordance(id).frame);
      assert.ok(vclose(selected.translation, expected.translation, 1e-12) && qclose(selected.rotation, expected.rotation, 1e-12), `${id} at ${seconds}`);
    }
  }
  assert.throws((): unknown => ride.frame("unknown" as AutoMovieArchetypeWheelchair.Affordance, 1), isArchetypeError);
});

test("poses the supplied full model only for a frame its narrow callback does not give", (): void => {
  const car = requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "hatchback" }));
  let full: number = 0;
  const ride = requireArchetypeFixture(AutoMovieArchetypeRide.along(car, TURN, (state) => ({
    get archetype(): typeof car {
      ++full;
      return requireArchetypeFixture(car.articulate({ wheel: 45 }));
    },
    placement: state.placement,
    frame: (id: AutoMovieArchetypeCar.Affordance): IAutoMovieTransform | undefined => (id === "wheel" ? car.affordance("wheel").frame : undefined),
  })));
  ride.frame("wheel", 1);
  assert.equal(full, 0);
  ride.frame("frontLeftSpin", 1);
  assert.equal(full, 1);
});
