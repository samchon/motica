import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieJoint, IAutoMovieMotionEntityPlan, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieMotionFixture } from "../../../entity/AutoMovieMotionFixture";
import { pogo } from "./pogo";

describe("pogo", () => {
  test("publishes each hop's stance and flight cues in order, from the start to the last touchdown", () => {
    const plan = success(pogo(props()));
    assert.deepEqual(
      plan.instants.map(({ name }) => name),
      ["touchdown1", "takeoff1", "apex1", "touchdown2", "takeoff2", "apex2", "touchdown3"],
    );
    const times: number[] = plan.instants.map(({ time }) => time);
    assert.equal(plan.start, 8);
    assert.equal(times[0], 8);
    assert.equal(plan.end, times[6]);
    assert.ok(times.every((time, index) => index === 0 || time > times[index - 1]!));
  });

  test("holds the tip on the support while the spring compresses and lifts it by the apex in flight", () => {
    const plan = success(pogo(props()));
    const times: number[] = plan.instants.map(({ time }) => time);
    const read = AutoMovieEngineEntity.prepare(ENTITY);
    const support: IAutoMovieVector3 = { x: 4, y: 1.5, z: -2 };
    const raised: IAutoMovieVector3 = { ...support, y: support.y + APEX };
    const stance: number = (times[0]! + times[1]!) / 2;
    for (const [time, expected, compressed] of [
      [times[5]!, raised, false],
      [stance, support, true],
      [times[1]!, support, false],
      [times[2]!, raised, false],
      [stance, support, true],
    ] as const) {
      const pose = plan.pose(time);
      const tip: IAutoMovieVector3 = read.pose(pose).links.car.position;
      for (const axis of ["x", "y", "z"] as const)
        assert.ok(Math.abs(tip[axis] - expected[axis]) < 1e-9, `${axis} at ${time}`);
      if (compressed) assert.ok(pose.travels.car! > 0, `compressed at ${time}`);
      else assert.ok(Math.abs(pose.travels.car!) < 1e-9, `extended at ${time}`);
    }
  });

  test("reads the ground once in preparation and none while sampling", () => {
    const ground = { reads: 0 };
    const plan = success(pogo(props(ground)));
    assert.equal(ground.reads, 1);
    for (const t of [plan.end, plan.start, (plan.start + plan.end) / 2, plan.end + 1, plan.start])
      plan.pose(t), plan.rate(t);
    assert.equal(ground.reads, 1);
    assert.ok(plan.rate(plan.end)!.velocity.y < 0);
    assert.ok(Math.abs(plan.rate(plan.end + 1)!.velocity.y) < 1e-9);
  });

  test("refuses a tip too short for the compression, with its necessary travel", () => {
    const short: IAutoMovieEntity<Link> = withCar({
      type: "prismatic",
      axis: { x: 0, y: 1, z: 0 },
      limit: { type: "range", min: 0, max: 0 },
    });
    const travel = pogo({ ...props(), entity: short });
    assert.ok(!travel.success, "a refusal on an axis");
    const issue = travel.errors[0];
    assert.ok(issue?.feasible?.kind === "range");
    assert.equal(issue.axis, "tip.limit.max");
    assert.ok(issue.feasible.minimum !== null && issue.feasible.minimum > 0);
    assert.deepEqual(travel.value?.pose(9).root.position, { x: 4, y: 2.3, z: -2 });
  });

  test("refuses a tip that is no independent prismatic joint", () => {
    const hinged = pogo({
      ...props(),
      entity: withCar({ type: "revolute", axis: { x: 1, y: 0, z: 0 }, limit: { type: "range", min: -90, max: 90 } }),
    });
    assert.equal(hinged.success, false);
    if (!hinged.success) assert.equal(hinged.errors[0]?.axis, "tip");
  });

  test("refuses a start so late that its cues collapse on the film clock", () => {
    const clock = pogo({ ...props(), start: Number.MAX_VALUE });
    assert.equal(clock.success, false);
    if (!clock.success) assert.equal(clock.errors[0]?.axis, "start");
  });
});

type Link = "shaft" | "car";

const LEG: number = 0.8;
const APEX: number = 0.25;

/** A fixed shaft and a car sliding along +Y, a leg's length below it at rest. */
function withCar(joint: IAutoMovieJoint): IAutoMovieEntity<Link> {
  const rest = (y: number) => ({
    translation: { x: 0, y, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  });
  return {
    id: "pogo",
    profile: null,
    rig: {
      id: "pogo",
      bones: [
        { bone: "shaft", parent: null, rest: rest(0), joint: { type: "fixed" } },
        { bone: "car", parent: "shaft", rest: rest(-LEG), joint },
      ],
    },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };
}

const ENTITY: IAutoMovieEntity<Link> = withCar({
  type: "prismatic",
  axis: { x: 0, y: 1, z: 0 },
  limit: { type: "range", min: 0, max: 30 },
});

/** Two hops from 8 s at a ground 1.5 m high, counting ground reads. */
function props(ground: { reads: number } = { reads: 0 }): AutoMovieMotionFixture.IPogo<Link> {
  return {
    entity: ENTITY,
    tip: "car",
    start: 8,
    hop: {
      count: 2,
      origin: { x: 4, y: 0, z: -2 },
      ground: (): number => {
        ++ground.reads;
        return 1.5;
      },
      mass: 70,
      stiffness: 10_000,
      leg: LEG,
      apex: APEX,
    },
  };
}

/** The plan of an admitted pogo. */
function success(result: AutoMovieMotionFixture.IPogoResult<Link>): IAutoMovieMotionEntityPlan<Link> {
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  assert.ok(result.value !== null);
  return result.value;
}
