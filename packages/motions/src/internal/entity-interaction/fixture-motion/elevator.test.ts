import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionEntityPlan, IAutoMovieMotionFixture } from "@automovie/interface";

import { AutoMovieMotionFixture } from "../../../entity/AutoMovieMotionFixture";
import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { elevator } from "./elevator";

describe("elevator", () => {
  test("stands at its landing, then shuts, departs, arrives and opens each trip one door time apart", () => {
    const plan = run(props());
    assert.equal(plan.pose(0).travels.car, 0);
    assert.deepEqual(
      plan.instants.map(({ name }) => name),
      ["shut1", "depart1", "arrive1", "open1", "shut2", "depart2", "arrive2", "open2"],
    );
    const at = cue(plan);
    for (const k of [1, 2]) {
      assert.equal(at(`depart${k}`), at(`shut${k}`) + 2);
      assert.equal(at(`open${k}`), at(`arrive${k}`) + 2);
    }
    assert.equal(at("shut1"), 1);
    assert.equal(at("shut2"), 30);
    assert.ok(Math.abs(plan.pose(at("arrive1")).travels.car! - 10.5) < 1e-9);
    assert.ok(Math.abs(plan.pose(at("arrive2")).travels.car! - 3.5) < 1e-9);
    assert.equal(plan.start, 1);
    assert.equal(plan.end, at("open2"));
  });

  test("rides within the rated speed and acceleration with the doors shut", () => {
    const plan = run(props());
    const at = cue(plan);
    const h: number = 1e-3;
    let speed: number = 0;
    let acceleration: number = 0;
    for (let t: number = at("depart1"); t <= at("arrive1"); t += 0.01) {
      const minus: number = plan.pose(t - h).travels.car!;
      const here: number = plan.pose(t).travels.car!;
      const plus: number = plan.pose(t + h).travels.car!;
      speed = Math.max(speed, Math.abs(plus - minus) / (2 * h));
      acceleration = Math.max(acceleration, Math.abs(plus - 2 * here + minus) / (h * h));
      if (t > at("depart1") && t < at("arrive1")) assert.equal(plan.pose(t).travels.left, 0, `${t} s`);
    }
    assert.ok(speed <= RATED.speed * (1 + 1e-6), `speed ${speed}`);
    assert.ok(acceleration <= RATED.acceleration * (1 + 1e-3), `acceleration ${acceleration}`);
  });

  test("opens both doors fully at each open cue and holds them shut before the first trip", () => {
    const plan = run(props());
    const at = cue(plan);
    for (const name of ["open1", "open2"]) {
      const { travels } = plan.pose(at(name));
      assert.ok(Math.abs(travels.left! - 0.5) < 1e-12, name);
      assert.ok(Math.abs(travels.right! - 0.5) < 1e-12, name);
    }
    assert.equal(plan.pose(0.5).travels.right, 0);
  });

  test("refuses a trip before the previous doors open, a missing landing and a car without a slide", () => {
    const open1: number = cue(run(props()))("open1");
    const early = AutoMovieMotionFixture.elevator({
      ...props(),
      trips: [{ to: 3, start: 1 }, { to: 1, start: open1 - 0.5 }],
    });
    assert.equal(early.success, false);
    if (!early.success) {
      const issue = early.errors[0];
      assert.ok(issue);
      assert.equal(issue.axis, "trips[1].start");
      assert.equal(issue.feasible?.kind === "range" ? issue.feasible.minimum : undefined, open1);
      assert.deepEqual(issue.location?.point, props().placement.position);
      assert.equal(issue.location?.filmTime, open1 - 0.5);
      assert.equal(early.value.end, open1);
      assert.deepEqual(early.value.instants.map(({ name }) => name), ["shut1", "depart1", "arrive1", "open1"]);
      assert.equal(early.value.pose(open1 + 5).travels.car, 10.5);
    }
    const missing = elevator({ ...props(), trips: [{ to: 4, start: 1 }] });
    assert.equal(missing.success, false);
    if (!missing.success) assert.equal(missing.errors[0]?.axis, "trips[0].to");
    const fixed = elevator({ ...props(), car: "shaft" });
    assert.equal(fixed.success, false);
    if (!fixed.success) assert.equal(fixed.errors[0]?.axis, "car");
  });
});

type Link = "shaft" | "car" | "left" | "right";

const RATED: IAutoMovieMotionFixture.IRated = { speed: 1.6, acceleration: 1, jerk: 1.2 };

/** A car at the ground landing riding up to the top at 1 s and down to the second at 30 s. */
function props(): IAutoMovieMotionFixture.IElevatorProps<Link> {
  return {
    entity: fixtureEntities.elevator(),
    placement: fixtureEntities.ORIGIN,
    car: "car",
    landings: [0, 3.5, 7, 10.5],
    landing: 0,
    rated: RATED,
    doors: [
      { link: "left", open: 0.5 },
      { link: "right", open: 0.5 },
    ],
    doorDuration: 2,
    trips: [
      { to: 3, start: 1 },
      { to: 1, start: 30 },
    ],
  };
}

/** The admitted elevator. */
function run(input: IAutoMovieMotionFixture.IElevatorProps<Link>): IAutoMovieMotionEntityPlan<Link> {
  const result = elevator(input);
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}

/** The second of a named cue. */
function cue(plan: IAutoMovieMotionEntityPlan<Link>): (name: string) => number {
  return (name: string): number => plan.instants.find((instant) => instant.name === name)!.time;
}
