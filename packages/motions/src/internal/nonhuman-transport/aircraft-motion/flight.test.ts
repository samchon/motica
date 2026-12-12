import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeAircraft } from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionTrajectoryPlanner,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
} from "@automovie/interface";
import type { AutoMovieMotionAircraft } from "../../../entity/AutoMovieMotionAircraft";
import { flight as aircraftFlight } from "./flight";
import { along as aircraftAlong } from "./along";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Pins fixed-wing entity cues and held poses on the film clock.
 *
 * Scenarios:
 *
 * 1. A takeoff starting at second 4 reaches rotation at 9 and lift-off at 11.
 * 2. An approach starts its flare at second 20 and cues touchdown at the runway.
 * 3. A glide, roll and loop publish leg starts at seconds 4, 6 and 9.
 * 4. Endpoint poses hold outside the flight and an empty course refuses.
 * 5. A banked pass keeps a prepared trajectory's clock and bank refusal.
 * 6. The stock aircraft's bound propeller turns at full power through the
 *    take-off, cruise power level and idle through the landing, with no step
 *    at a leg boundary; unbound, every joint rests.
 * 7. A banked pass turns a bound propeller at cruise power.
 * 8. A propeller that is not a free continuous joint about body Z refuses.
 */
describe("entity aircraft flight", () => {
  /** A rigid fixed-wing model with the course reference point at its origin. */
  const AIRCRAFT: IAutoMovieEntity<"body"> = {
    id: "aircraft",
    profile: null,
    rig: {
      id: "aircraft-rig",
      bones: [
        {
          bone: "body",
          parent: null,
          joint: { type: "fixed" },
          rest: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };

  /** The central-difference step for travel rates, seconds. */
  const STEP: number = 1e-4;

  test("pins fixed-wing entity cues and held poses on the film clock", () => {
    const course: AutoMovieMotionAircraft.IFlight<"body">["course"] = {
      start: {
        position: { x: 0, y: 2, z: 0 },
        heading: 0,
        climb: 0,
        speed: 0,
        time: 4,
      },
      acceleration: 4,
      deceleration: 4,
      legs: [
        {
          type: "takeoff",
          rotate: 20,
          pitch: 8,
          duration: 2,
          climb: 10,
          speed: 24,
          height: 6,
        },
      ],
    };
    const takeoff = aircraftFlight({ entity: AIRCRAFT, course });
    if (!takeoff.success) assert.fail(takeoff.errors.map((error) => error.reason).join("\n"));
    const plan = takeoff.value;
    equals(
      "takeoff cue names",
      plan.instants.map(({ name }): string => name),
      ["leg1Start", "rotate", "liftoff"],
    );
    predicate(
      "takeoff publishes film times for the authored ground roll and rotation",
      nclose(plan.start, 4) &&
        nclose(plan.instants[0]!.time, 4) &&
        nclose(plan.instants[1]!.time, 9) &&
        nclose(plan.instants[2]!.time, 11),
    );
    const rotation = plan.pose(10).root;
    const held = plan.pose(plan.end + 1);
    predicate(
      "root and rates use the same film second and out-of-order reads replay",
      plan.entity === AIRCRAFT &&
        vclose(plan.pose(3).root.position, course.start.position) &&
        vclose(held.root.position, plan.pose(plan.end).root.position) &&
        qclose(held.root.rotation, plan.pose(plan.end).root.rotation) &&
        qclose(rotation.rotation, plan.rate(10)!.transform.rotation) &&
        vclose(rotation.position, plan.pose(10).root.position),
    );
    equals("fixed-wing joints stay at rest", held.travels, {});

    const landing = aircraftFlight({
      entity: AIRCRAFT,
      course: {
        ...course,
        start: {
          ...course.start,
          position: { x: 0, y: 7, z: 0 },
          climb: -6,
          speed: 20,
          time: 20,
        },
        legs: [
          {
            type: "flare",
            ground: 2,
            height: 5,
            descent: 6,
            sink: 0.5,
            pitch: 8,
            touchdown: 20,
            speed: 0,
          },
        ],
      },
    });
    if (!landing.success) assert.fail(landing.errors.map((error) => error.reason).join("\n"));
    const { instants, end, pose } = landing.value;
    equals(
      "landing cue names",
      instants.map(({ name }): string => name),
      ["leg1Start", "flare", "touchdown"],
    );
    predicate(
      "flare starts on cue and touchdown marks the start of the rollout",
      nclose(instants[1]!.time, 20) &&
        nclose(pose(instants[2]!.time).root.position.y, 2) &&
        nclose(end - instants[2]!.time, 5),
    );

    const display = aircraftFlight({
      entity: AIRCRAFT,
      course: {
        ...course,
        start: {
          ...course.start,
          position: { x: 0, y: 80, z: 0 },
          climb: -6,
          speed: 20,
        },
        legs: [
          { type: "climb", length: 40, angle: -6, speed: 20 },
          { type: "roll", length: 60, angle: 360 },
          { type: "loop", radius: 40, angle: 360, speed: 20 },
        ],
      },
    });
    if (!display.success) assert.fail(display.errors.map((error) => error.reason).join("\n"));
    const starts: readonly number[] = [4, 6, 9];
    predicate(
      "leg cues keep the glide, roll and loop in the authored order",
      display.value.instants.length === starts.length &&
        display.value.instants.every(
          ({ name, time }, index): boolean =>
            name === `leg${index + 1}Start` && nclose(time, starts[index]!),
        ),
    );
    const empty = aircraftFlight({
      entity: AIRCRAFT,
      course: { ...course, legs: [] },
      propeller: "body",
    });
    assert.equal(empty.success, false);
    assert.deepEqual(
      empty.errors.map(({ cause, path }) => [cause, path]),
      [["legs", "$input.course.legs"], ["propellerBinding", "$input.propeller"]],
    );
    const emptyHold: ReturnType<typeof empty.value.pose> =
      empty.value.pose(empty.value.end + 1);
    assert.ok(vclose(emptyHold.root.position, course.start.position));
    assert.deepEqual(emptyHold.travels, {});
    bankedPass();
  });

  test("turns the stock aircraft's bound propeller at each phase's engine speed", () => {
    const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(
      requireArchetypeFixture(AutoMovieArchetypeAircraft.create()),
    );
    const course: AutoMovieMotionAircraft.IFlight<string>["course"] = {
      start: {
        position: { x: 0, y: 0, z: 0 },
        heading: 0,
        climb: 0,
        speed: 0,
        time: 4,
      },
      acceleration: 1.4,
      deceleration: 1.4,
      legs: [
        {
          type: "takeoff",
          rotate: 28,
          pitch: 8,
          duration: 2,
          climb: 10,
          speed: 32,
          height: 15,
        },
        { type: "climb", length: 900, angle: 0, speed: 32 },
        {
          type: "flare",
          ground: 0,
          height: 5,
          descent: 3,
          sink: 1,
          pitch: 6,
          touchdown: 28,
          speed: 0,
        },
      ],
    };
    const bound = aircraftFlight({ entity, course, propeller: "propeller" });
    if (!bound.success) assert.fail(bound.errors.map((error) => error.reason).join("\n"));
    const plan: IAutoMovieMotionEntityPlan<string> = bound.value;
    const travel = (t: number): number => plan.pose(t).travels.propeller!;
    const rate = (t: number): number =>
      (travel(t + STEP) - travel(t - STEP)) / (2 * STEP);
    const cue = (name: string): number =>
      plan.instants.find((instant): boolean => instant.name === name)!.time;
    // The Cessna 172S POH's engine speeds, 6 degrees per second per rpm.
    const full: number = 6 * 2350;
    const cruise: number = 6 * 2550;
    const idle: number = 6 * 600;
    const level: number = cue("leg2Start");
    const landing: number = cue("leg3Start");
    const steady: readonly [number, number][] = [
      [cue("rotate"), full],
      [level - 0.5, full],
      [(level + landing) / 2, cruise],
      [landing - 0.5, cruise],
      [cue("touchdown"), idle],
      [plan.end - 0.5, idle],
    ];
    predicate(
      "the engine opens at idle on the runway and the travel holds outside the flight",
      travel(plan.start - 1) === 0 &&
        nclose(travel(plan.start), 0) &&
        Math.abs(rate(plan.start + 2 * STEP) - idle) <= 0.1 &&
        travel(plan.end + 1) === travel(plan.end),
    );
    for (const [time, expected] of steady)
      predicate(
        `the propeller turns at ${expected} deg/s at ${time} s`,
        Math.abs(rate(time) - expected) <= 1e-3,
      );
    for (const boundary of [level, landing])
      predicate(
        `the propeller's speed is continuous across the leg boundary at ${boundary} s`,
        Math.abs(rate(boundary - 1e-3) - rate(boundary + 1e-3)) <= 0.01,
      );
    predicate(
      "the stock crank turns clockwise seen from the cockpit, positive about +Z",
      travel(plan.end) > 0,
    );

    const glider = aircraftFlight({ entity, course });
    if (!glider.success) assert.fail(glider.errors.map((error) => error.reason).join("\n"));
    for (const time of [plan.start, cue("rotate"), level, landing, plan.end])
      equals(
        `an unbound aircraft keeps every joint at rest at ${time} s`,
        glider.value.pose(time).travels,
        {},
      );

    const pass = aircraftAlong({
      entity,
      plan: passRoute(),
      propeller: "propeller",
    });
    if (!pass.success) assert.fail(pass.errors.map((error) => error.reason).join("\n"));
    const { start, end, pose } = pass.value;
    const turned = (t: number): number => pose(t).travels.propeller!;
    predicate(
      "a banked pass turns a bound propeller at cruise power",
      turned(start) === 0 &&
        Math.abs(
          (turned((start + end) / 2 + STEP) - turned((start + end) / 2 - STEP)) /
            (2 * STEP) -
            cruise,
        ) <= 1e-3 &&
        turned(end + 1) === turned(end),
    );
  });

  test("refuses a propeller that is not a free continuous joint about body Z", () => {
    const fixed = aircraftAlong({
      entity: AIRCRAFT,
      plan: passRoute(),
      propeller: "body",
    });
    predicate(
      "a fixed link refuses the binding",
      !fixed.success && fixed.errors.some((error) =>
        error.cause === "propellerBinding" &&
        error.axis === "propeller" &&
        error.value === "body",
      ),
    );
    const upright: IAutoMovieEntity<"body" | "hub"> = {
      ...AIRCRAFT,
      rig: {
        id: "upright-rig",
        bones: [
          ...AIRCRAFT.rig.bones,
          {
            bone: "hub",
            parent: "body",
            joint: { type: "continuous", axis: { x: 0, y: 1, z: 0 } },
            rest: {
              translation: { x: 0, y: 0, z: 2 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
          },
        ],
      },
    };
    const tilted = aircraftAlong({
      entity: upright,
      plan: passRoute(),
      propeller: "hub",
    });
    predicate(
      "a hub turning about body +Y refuses its axis",
      !tilted.success && tilted.errors.some((error) =>
        error.cause === "propellerBinding" &&
        typeof error.value === "number" &&
        nclose(error.value, 90),
      ),
    );
  });

  /** A level quarter turn at 10 m/s. */
  function passRoute(): AutoMovieMotionAircraft.IAlong<string>["plan"] {
    const route = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      cruise: 10,
      startSpeed: 10,
      endSpeed: 10,
      legs: [{ kind: "turn", radius: 10, angle: 90 }],
    });
    if (!route.success) throw new Error(route.errors[0]!.reason);
    return route.value;
  }


  /** Bind a timed pass and keep the owning kernel's bank admission. */
  function bankedPass(): void {
    const route = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      cruise: 10,
      startSpeed: 10,
      endSpeed: 10,
      legs: [{ kind: "turn", radius: 10, angle: 90 }],
    });
    if (!route.success) throw new Error(route.errors[0]!.reason);
    const flight = aircraftAlong({
      entity: AIRCRAFT,
      plan: route.value,
    });
    if (!flight.success) assert.fail(flight.errors.map((error) => error.reason).join("\n"));
    const plan = flight.value;
    const instants = route.value.instants;
    const tight = aircraftAlong({
      entity: AIRCRAFT,
      plan: route.value,
      bank: 1,
    });
    predicate(
      "the pass keeps the trajectory's film clock and cues",
      nclose(plan.start, route.value.knots[0]!) &&
        nclose(plan.end, route.value.end) &&
        plan.instants.length === instants.length &&
        plan.instants.every(
          ({ name, time }, index): boolean =>
            name === instants[index]!.label && nclose(time, instants[index]!.time),
        ),
    );
    predicate(
      "the pass forwards the bank limit refusal",
      !tight.success && tight.errors.some((error) =>
        error.cause === "bank" &&
        error.axis === "plan" &&
        nclose(error.feasible?.maximum ?? Infinity, 1),
      ),
    );
  }
});
