import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCrowdAgent,
  IAutoMovieSteerCrowd,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionCrowd,
  AutoMovieEngineMotionCrowd as Crowd,
} from "../index";

/** A position and a velocity, world metres and metres per second. */
interface IKinematic {
  /** The position. */
  p: IAutoMovieVector3;

  /** The velocity. */
  u: IAutoMovieVector3;
}

describe("AutoMovieEngineMotionCrowd.flock", (): void => {
  /**
   * Parallel agents conserve their spacing and polarization.
   *
   * Scenarios:
   * 1. Two aligned agents separated vertically fly through a partial final step.
   * 2. Reading outside the take holds the endpoint at rest.
   */
  test("parallel agents conserve their spacing and polarization", (): void => {
    const velocity = { x: 0, y: 0, z: 1 };
    const result = AutoMovieEngineMotionCrowd.flock({
      agents: [0, 2].map((y) => ({ at: { x: 0, y, z: 0 }, velocity })),
      repulsion: 1,
      orientation: 4,
      attraction: 8,
      vision: 360,
      speed: 2,
      turn: 90,
      noise: 0,
      start: 2,
      end: 2.35,
      seed: "school",
    });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    for (const t of [2, 2.175, 2.35, 2.5]) {
      const z = 2 * (Math.min(t, 2.35) - 2);
      for (const [index, agent] of result.value.agents.entries())
        assert.ok(vclose(agent.at(t).transform.position, { x: 0, y: index * 2, z }), "parallel track");
      assert.ok(Math.abs(result.value.polarization(t) - 1) < 1e-10, "polarization");
    }
    assert.ok(vclose(result.value.agents[0]!.at(3).velocity, { x: 0, y: 0, z: 0 }), "held end");
  });

  /**
   * Flock reads replay the prepared take without resampling its environment.
   *
   * Scenarios:
   * 1. Two agents share one goal and obstacle read on each of three intervals.
   * 2. Out-of-order and mutated reads preserve the seeded trajectory.
   * 3. Invalid zones, speed, turn and duration identify their respective axis.
   */
  test("flock reads replay the prepared take without resampling its environment", (): void => {
    let goals = 0,
      obstacles = 0;
    const props: Crowd.IFlock = {
      agents: [0, 2].map((y) => ({
        at: { x: 0, y, z: 0 },
        velocity: { x: 0, y: 0, z: 1 },
      })),
      goal: () => {
        ++goals;
        return { x: 5, y: 1, z: 3 };
      },
      obstacles: [
        {
          radius: 0.5,
          centre: () => {
            ++obstacles;
            return { x: 0, y: 0, z: 8 };
          },
        },
      ],
      repulsion: 1,
      orientation: 4,
      attraction: 6,
      speed: 1,
      turn: 90,
      vision: 360,
      noise: 4,
      seed: "birds",
      start: 0,
      end: 0.25,
    };
    const result = Crowd.flock(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const track = result.value.agents[0]!;
    const expected = track.at(0.18).transform.position;
    track.at(0.18).transform.position.x = 900;
    track.at(-1);
    result.value.milling(0.21);
    assert.ok(vclose(track.at(0.18).transform.position, expected), "independent sample");
    assert.ok(goals === 3 && obstacles === 3, "one read per interval");
    const replay = Crowd.flock(props);
    if (!replay.success) throw new Error(replay.errors[0]!.fix);
    assert.ok(vclose(
        replay.value.agents[0]!.at(0.18).transform.position,
        expected,
        1e-12,
      ), "same seed");
    for (const [axis, value] of [
      ["orientation", 0],
      ["attraction", 2],
      ["speed", 0],
      ["turn", 0],
      ["end", 0],
    ] as const) {
      const failure = Crowd.flock({ ...props, [axis]: value });
      assert.ok(!failure.success && failure.errors[0]!.axis === axis && failure.errors[0]!.feasible !== null, "refused " + axis);
    }
  });

  /**
   * Rate-limited flock motion accumulates turns over each actual interval.
   *
   * Scenarios:
   * 1. Twelve agents turn at 30 degrees per second over two 100 ms intervals and one 50 ms interval.
   * 2. Out-of-order seeks preserve positions and velocities, with zero velocity outside the take.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the maximum turn rate, full and partial intervals, and held samples outside the take.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public flock kernel with separated agents and a goal beyond their turn limit, then reads each prepared track out of order.
   * @evidence contracts/development/testing.md#independent-expectations A turn rate of 30 degrees per second produces cumulative headings of 3, 6 and 7.5 degrees. The expected positions integrate the corresponding constant velocity over each elapsed interval.
   */
  test("rate-limited flock motion accumulates turns over each actual interval", (): void => {
    const result = Crowd.flock({
      agents: Array.from({ length: 12 }, (_, i) => ({
        at: { x: 2 * i, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 1 },
      })),
      goal: () => ({ x: 50, y: 0, z: 0 }),
      lead: 1,
      repulsion: 0.1,
      orientation: 0.2,
      attraction: 0.5,
      speed: 2,
      turn: 30,
      vision: 360,
      noise: 0,
      seed: "flock turn limit",
      start: 0,
      end: 0.25,
    });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const velocities = [3, 6, 7.5].map((degrees) => {
      const radians = (degrees * Math.PI) / 180;
      return { x: 2 * Math.sin(radians), y: 0, z: 2 * Math.cos(radians) };
    });
    const stopped = { x: 0, y: 0, z: 0 };
    const seeks = [
      { time: 0.25, travel: [0.1, 0.1, 0.05], interval: 2 },
      { time: 0.15, travel: [0.1, 0.05, 0], interval: 1 },
      { time: -1, travel: [0, 0, 0], interval: null },
      { time: 0.05, travel: [0.05, 0, 0], interval: 0 },
      { time: 1, travel: [0.1, 0.1, 0.05], interval: null },
    ];
    for (const { time, travel, interval } of seeks) {
      const dx = velocities.reduce((sum, v, i) => sum + v.x * travel[i]!, 0);
      const dz = velocities.reduce((sum, v, i) => sum + v.z * travel[i]!, 0);
      for (const [i, track] of result.value.agents.entries()) {
        const sample = track.at(time);
        assert.ok(vclose(sample.transform.position, { x: 2 * i + dx, y: 0, z: dz }, 1e-12), `agent ${i} position at ${time}`);
        assert.ok(vclose(
            sample.velocity,
            interval === null ? stopped : velocities[interval]!,
            1e-12,
          ), `agent ${i} velocity at ${time}`);
      }
    }
  });

  /**
   * The three concentric zones choose distinct directions in three dimensions.
   *
   * Scenarios:
   * 1. A neighbour overhead repels, aligns or attracts according to its distance.
   * 2. A narrow visual field hides the same overhead neighbour.
   * 3. At the outer radius, attraction uses each member's own field of view.
   * 4. A tangential ring mills while a radial group has zero polarization and milling.
   */
  test("the three concentric zones choose distinct directions in three dimensions", (): void => {
    const base: Crowd.IFlock = {
      agents: [],
      repulsion: 1,
      orientation: 3,
      attraction: 5,
      speed: 1,
      turn: 3600,
      vision: 360,
      noise: 0,
      seed: "zones",
      start: 0,
      end: 0.1,
    };
    const ahead = { x: 0, y: 0, z: 1 };
    for (const [height, vision, velocity] of [
      [0.5, 360, { x: 0, y: -1, z: 0 }],
      [2, 360, { x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 }],
      [4, 360, { x: 0, y: 1, z: 0 }],
      [4, 90, ahead],
    ] as const) {
      const result = Crowd.flock({
        ...base,
        vision,
        agents: [
          { at: { x: 0, y: 0, z: 0 }, velocity: ahead },
          { at: { x: 0, y: height, z: 0 }, velocity: { x: 1, y: 0, z: 0 } },
        ],
      });
      if (!result.success) throw new Error(result.errors[0]!.fix);
      assert.ok(vclose(result.value.agents[0]!.at(0.05).velocity, velocity), "zone heading");
    }
    const facing = { x: 1, y: 0, z: 0 };
    const pair = [
      { at: { x: 0, y: 0, z: 0 }, velocity: facing },
      { at: { x: 4, y: 3, z: 0 }, velocity: facing },
    ];
    const expected = [{ x: 0.8, y: 0.6, z: 0 }, facing];
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      const result = Crowd.flock({
        ...base,
        vision: 90,
        agents: order.map((index) => pair[index]!),
      });
      if (!result.success) throw new Error(result.errors[0]!.fix);
      for (const [slot, index] of order.entries())
        assert.ok(vclose(result.value.agents[slot]!.at(0.05).velocity, expected[index]!), `attraction boundary in slot ${slot}`);
    }
    for (const milling of [true, false]) {
      const agents = Array.from({ length: 8 }, (_, i) => {
        const a = (Math.PI * i) / 4;
        const x = Math.cos(a),
          z = Math.sin(a);
        return {
          at: { x: 4 * x, y: 0, z: 4 * z },
          velocity: milling ? { x: -z, y: 0, z: x } : { x: -x, y: 0, z: -z },
        };
      });
      const result = Crowd.flock({ ...base, agents, turn: 30 });
      if (!result.success) throw new Error(result.errors[0]!.fix);
      assert.ok(result.value.polarization(0.1) < 1e-8, "balanced group");
      assert.ok(Math.abs(result.value.milling(0.1) - Number(milling)) < 0.01, "rotational order");
    }
  });
});

describe("AutoMovieEngineMotionCrowd.steer", (): void => {
  /**
   * The engine's crowd steering pass keeps agents apart by anticipation, brings
   * each to its goal, does not depend on the order agents are listed in, and
   * never enters an obstacle that moves.
   *
   * Scenarios, agents of 0.25 m radius at 1.34 m/s, the mean desired speed of
   * Helbing and Molnar 1995:
   *
   * 1. Two agents head-on along one line 10 m apart: they never come within their
   *    summed radii, they pass on opposite sides (the lateral offset of each
   *    changes sign relative to the other), and both arrive.
   * 2. Two flows of six crossing at 90 degrees, each agent going 20 m along its flow
   *    to a goal of its own: no two agents overlap at any step and every agent
   *    arrives.
   * 3. A random crossing of 60 agents: the share of agent pairs whose time to
   *    collision falls under 1 s at some sample is smaller with the interaction
   *    than without it (the power law's qualitative oracle; Karamouzas, Skinner
   *    and Guy 2014 calibrate the force's scale on trajectories this test does
   *    not have).
   * 4. Listing the agents of scenario 2 in reverse order gives bit-identical
   *    trajectories.
   * 5. A 2 by 1 m box crossing a walker's way at 2 m/s: the walker's disc never
   *    enters the box at any 1/24 s sample, and the walker arrives.
   * 6. Moving and turning the whole of scenario 1 by 3 m and 37 degrees moves every
   *    trajectory rigidly, within 1e-6 m.
   * 7. Trajectory reads at the same off-grid time and after a seek own their position
   *    and velocity, even after the caller mutates an earlier read.
   * 8. Repeated corners at the start, turn and destination preserve the L-shaped
   *    route, and a route of only repeated corners stays at rest.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs the pass and reads its trajectories at every step: overlap, a wrong side, an agent that never arrives, an order-dependent sum, a moving obstacle entered, or a frame-dependent law is caught.
   * @evidence contracts/development/testing.md#independent-expectations Non-penetration and arrival are the requirement; the head-on side change and the order and frame invariances follow from the law's symmetry; the close-call comparison is the paper's qualitative finding against a non-interacting control, since the force scale is uncalibrated.
   * @evidence contracts/development/common.md#meaningful-documentation Head-on, crossing and random crowds exercise minimum separation. Reverse order, transformed inputs, a moving box and repeated off-grid samples exercise invariance and ownership.
   */
  test("the engine's crowd steering pass keeps agents apart by anticipation, brings each to its goal, does not depend on the order agents are listed in, and never enters an obstacle that moves", (): void => {
    const findings: string[] = [];
    const R: number = 0.25;
    const v: number = 1.34;
    function agent(
      at: IAutoMovieVector3,
      goal: IAutoMovieVector3,
    ): IAutoMovieCrowdAgent {
      return { at, goal, radius: R, speed: v, start: 0 };
    }
    function point(x: number, z: number): IAutoMovieVector3 {
      return { x, y: 0, z };
    }
    function gap(
      result: IAutoMovieSteerCrowd.IResult,
      n: number,
      t: number,
    ): number {
      let least: number = Infinity;
      for (let i: number = 0; i < n; ++i)
        for (let j: number = i + 1; j < n; ++j) {
          const a: IAutoMovieVector3 = result.trajectories[i]!.at(t).position;
          const b: IAutoMovieVector3 = result.trajectories[j]!.at(t).position;
          least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z));
        }
      return least;
    }

    // 1. Head-on.
    const ends: IAutoMovieVector3[] = [point(0, 10), point(0.01, 0)];
    const pair: IAutoMovieCrowdAgent[] = [
      agent(point(0, 0), ends[0]!),
      agent(point(0.01, 10), ends[1]!),
    ];
    const headOn: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer(
      {
        agents: pair,
        start: 0,
        end: 14,
      },
    );
    let closest: number = Infinity;
    for (let t: number = 0; t <= 14; t += 1 / 24)
      closest = Math.min(closest, gap(headOn, 2, t));
    if (!(closest >= 2 * R))
      findings.push(
        `head-on: the agents came ${closest.toFixed(3)} m apart, at least ${2 * R} m expected`,
      );
    // They pass when their order along the line flips while each keeps to its own side of the other.
    function along(t: number): number {
      return (
        headOn.trajectories[0]!.at(t).position.z - headOn.trajectories[1]!.at(t).position.z
      );
    }
    if (!(along(0) < 0 && along(14) > 0))
      findings.push("head-on: the agents did not pass each other");
    for (const [i, c] of headOn.trajectories.entries())
      if (c.arrival === null) findings.push(`head-on: agent ${i} did not arrive`);

    const seek: number = 3.153;
    const first = headOn.trajectories[0]!.at(seek);
    const position: IAutoMovieVector3 = { ...first.position };
    const velocity: IAutoMovieVector3 = { ...first.velocity };
    first.position.x += 100;
    first.velocity.z += 100;
    headOn.trajectories[1]!.at(seek);
    const shared = headOn.trajectories[0]!.at(seek);
    headOn.trajectories[1]!.at(8);
    const returned = headOn.trajectories[0]!.at(seek);
    assert.ok(vclose(shared.position, position, 1e-12) &&
        vclose(shared.velocity, velocity, 1e-12) &&
        vclose(returned.position, position, 1e-12) &&
        vclose(returned.velocity, velocity, 1e-12), "same-time projection and seek return caller-owned trajectory samples");

    // 2. Crossing flows, each agent going 20 m along its flow to a place of its own: two people cannot stand on one goal.
    const flows: IAutoMovieCrowdAgent[] = [];
    for (let k: number = 0; k < 6; ++k) {
      flows.push(
        agent(
          point(-8 - 1.2 * k, 0.9 * (k % 2)),
          point(12 - 1.2 * k, 0.9 * (k % 2)),
        ),
      );
      flows.push(
        agent(
          point(0.9 * (k % 2), -8 - 1.2 * k),
          point(0.9 * (k % 2), 12 - 1.2 * k),
        ),
      );
    }
    const crossing: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({
        agents: flows,
        start: 0,
        end: 30,
      });
    for (let t: number = 0; t <= 30; t += 1 / 24) {
      const d: number = gap(crossing, flows.length, t);
      if (d < 2 * R - 1e-6) {
        findings.push(
          `crossing flows: two agents ${d.toFixed(3)} m apart at ${t.toFixed(2)} s`,
        );
        break;
      }
    }
    if (crossing.contacts.length !== 0)
      findings.push(
        `crossing flows: ${crossing.contacts.length} contacts reported`,
      );
    crossing.trajectories.forEach(
      (c: IAutoMovieCrowdAgent.ITrajectory, i: number): void => {
        if (c.arrival === null)
          findings.push(`crossing flows: agent ${i} did not arrive`);
      },
    );

    // 3. Close calls against a non-interacting control.
    let seed: number = 12345;
    function random(): number {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    const crowd: IAutoMovieCrowdAgent[] = [];
    const goals: IAutoMovieVector3[] = [];
    for (let k: number = 0; k < 60; ++k) {
      const a: number = random() * 2 * Math.PI;
      goals.push(point(-12 * Math.sin(a), -12 * Math.cos(a)));
      crowd.push(
        agent(
          point(12 * Math.sin(a) + random(), 12 * Math.cos(a) + random()),
          goals[k]!,
        ),
      );
    }
    function ttc(result: IAutoMovieSteerCrowd.IResult | null): number {
      let close: number = 0;
      for (let i: number = 0; i < crowd.length; ++i)
        for (let j: number = i + 1; j < crowd.length; ++j)
          for (let t: number = 0; t <= 20; t += 0.25) {
            function at(k: number): IKinematic {
          if (result !== null) {
            const s: {
              position: IAutoMovieVector3;
              velocity: IAutoMovieVector3;
            } = result.trajectories[k]!.at(t);
            return { p: s.position, u: s.velocity };
          }
          const c: IAutoMovieCrowdAgent = crowd[k]!;
          const g: IAutoMovieVector3 = goals[k]!;
          const L: number = Math.hypot(g.x - c.at.x, g.z - c.at.z);
          const s: number = Math.min(L, v * t);
          return {
                p: point(
                  c.at.x + ((g.x - c.at.x) * s) / L,
                  c.at.z + ((g.z - c.at.z) * s) / L,
                ),
                u:
                  s < L
                    ? point(((g.x - c.at.x) * v) / L, ((g.z - c.at.z) * v) / L)
                    : point(0, 0),
              };
        }
            const a: IKinematic = at(i);
            const b: IKinematic = at(j);
            const dx: number = b.p.x - a.p.x;
            const dz: number = b.p.z - a.p.z;
            const ux: number = a.u.x - b.u.x;
            const uz: number = a.u.z - b.u.z;
            const A: number = ux * ux + uz * uz;
            const B: number = dx * ux + dz * uz;
            const C: number = dx * dx + dz * dz - 4 * R * R;
            const D: number = B * B - A * C;
            if (A > 1e-12 && B > 0 && D > 0 && (B - Math.sqrt(D)) / A < 1) {
              ++close;
              break;
            }
          }
      return close;
    }
    const steered: number = ttc(
      AutoMovieEngineMotionCrowd.steer({ agents: crowd, start: 0, end: 20 }),
    );
    const control: number = ttc(null);
    if (!(steered < control))
      findings.push(
        `random crossing: ${steered} pairs came within 1 s of colliding with the interaction and ${control} without; fewer expected`,
      );

    // 4. Order independence.
    const reversed: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({
        agents: [...flows].reverse(),
        start: 0,
        end: 30,
      });
    for (let t: number = 0; t <= 30; t += 0.5)
      flows.forEach((_: IAutoMovieCrowdAgent, i: number): void => {
        const a: IAutoMovieVector3 = crossing.trajectories[i]!.at(t).position;
        const b: IAutoMovieVector3 =
          reversed.trajectories[flows.length - 1 - i]!.at(t).position;
        if (a.x !== b.x || a.z !== b.z)
          findings.push(`order: agent ${i} differs at ${t} s`);
      });

    // 5. A moving box.
    const box: IAutoMovieCrowdAgent.IObstacle = {
      footprint: [point(-0.5, -1), point(0.5, -1), point(0.5, 1), point(-0.5, 1)],
      motion: (s: number): { position: IAutoMovieVector3; yaw: number } => ({
        position: point(-10 + 2 * s, 5),
        yaw: 90,
      }),
    };
    const dodge: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer({
      agents: [agent(point(0, 0), point(0, 10))],
      obstacles: [box],
      start: 0,
      end: 20,
    });
    for (let t: number = 0; t <= 20; t += 1 / 24) {
      const p: IAutoMovieVector3 = dodge.trajectories[0]!.at(t).position;
      const c: IAutoMovieVector3 = box.motion!(t).position;
      // The box's own x (1 m wide) runs along -Z at yaw 90, its z (2 m long) along +X.
      const dx: number = Math.max(0, Math.abs(p.x - c.x) - 1);
      const dz: number = Math.max(0, Math.abs(p.z - c.z) - 0.5);
      if (Math.hypot(dx, dz) < R - 1e-6) {
        findings.push(
          `moving box: the walker's disc enters it at ${t.toFixed(2)} s`,
        );
        break;
      }
    }
    if (dodge.trajectories[0]!.arrival === null)
      findings.push("moving box: the walker did not arrive");

    // 6. A moved and turned frame.
    const turn: number = (37 * Math.PI) / 180;
    function move(p: IAutoMovieVector3): IAutoMovieVector3 {
      return point(
        3 + p.x * Math.cos(turn) + p.z * Math.sin(turn),
        -1 - p.x * Math.sin(turn) + p.z * Math.cos(turn),
      );
    }
    const moved: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer({
      agents: pair.map(
        (a: IAutoMovieCrowdAgent, i: number): IAutoMovieCrowdAgent => ({
          ...a,
          at: move(a.at),
          goal: move(ends[i]!),
        }),
      ),
      start: 0,
      end: 14,
    });
    for (let t: number = 0; t <= 14; t += 0.5)
      for (let i: number = 0; i < 2; ++i) {
        const a: IAutoMovieVector3 = move(headOn.trajectories[i]!.at(t).position);
        const b: IAutoMovieVector3 = moved.trajectories[i]!.at(t).position;
        if (Math.hypot(a.x - b.x, a.z - b.z) > 1e-6) {
          findings.push(
            `frame: agent ${i} at ${t} s is ${Math.hypot(a.x - b.x, a.z - b.z)} m off its moved trajectory`,
          );
          break;
        }
      }
    const waypoints: readonly IAutoMovieVector3[] = [point(0, 2), point(2, 2)];
    const decorated: readonly IAutoMovieVector3[] = Object.assign(
      [...waypoints],
      point(12, 0),
    );
    const baseline: IAutoMovieCrowdAgent.ITrajectory = trajectory(waypoints);
    const samePath: IAutoMovieCrowdAgent.ITrajectory = trajectory(decorated);
    const repeated: IAutoMovieCrowdAgent.ITrajectory = trajectory([
      point(0, 0),
      waypoints[0]!,
      waypoints[0]!,
      waypoints[1]!,
      waypoints[1]!,
    ]);
    const still: IAutoMovieCrowdAgent.ITrajectory = trajectory([
      point(0, 0),
      point(0, 0),
    ]);
    const destination: IAutoMovieVector3 = point(0, 2);
    const direct: IAutoMovieCrowdAgent.ITrajectory = trajectory(destination);
    const single: IAutoMovieCrowdAgent.ITrajectory = trajectory([destination]);
    for (const seconds of [0, 0.7, 1.8, 3, 5]) {
      const expected: IAutoMovieVector3 = baseline.at(seconds).position;
      const actual: IAutoMovieVector3 = samePath.at(seconds).position;
      assert.ok(vclose(expected, actual, 1e-10), `an array with point fields follows every waypoint at ${seconds} s (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
      assert.ok(vclose(direct.at(seconds).position, single.at(seconds).position, 1e-10), "one waypoint and a direct goal agree");
      assert.ok(vclose(
          baseline.at(seconds).position,
          repeated.at(seconds).position,
          1e-10,
        ) &&
          vclose(
            baseline.at(seconds).velocity,
            repeated.at(seconds).velocity,
            1e-10,
          ), "repeated corners preserve the route and velocity");
      assert.ok(vclose(still.at(seconds).position, point(0, 0), 1e-10) &&
          vclose(still.at(seconds).velocity, point(0, 0), 1e-10), "coincident waypoints stay at rest");
    }
    assert.deepEqual(samePath.arrival, baseline.arrival, "decorated path arrival");
    assert.throws(() =>
      trajectory(Object.assign([], destination)), "an empty array has no goal even with point fields");
    assert.deepEqual(findings, [], "the crowd steering pass");

    function trajectory(
      goal: IAutoMovieCrowdAgent["goal"],
    ): IAutoMovieCrowdAgent.ITrajectory {
      return AutoMovieEngineMotionCrowd.steer({
        agents: [{ ...agent(point(0, 0), point(0, 0)), goal }],
        start: 0,
        end: 5,
      }).trajectories[0]!;
    }
  });

  /**
   * Pins the synthetic disc response through the public crowd trajectory.
   *
   * Scenarios:
   *
   * 1. Discs overlapping by 0.25 m retain ordinary capped steering without
   *    the option. The option adds opposite normal acceleration or slip damping.
   * 2. Discs that only touch receive zero added response. A translated
   *    rectangle gives its contacting disc both outward and tangential response.
   * 3. An off-grid onset preserves the prefix and changes the desired speed for
   *    the suffix. An onset at the final second preserves the unconfigured pass.
   * 4. Negative coefficients and a zero desired speed are refused at ingress.
   * 5. Persistent overlaps confirm in input order. A one-knot overlap is
   *    skipped, and later sustained entries each report their first knot.
   * 6. Three distant pairs include equal summed radii and a larger sum. Each
   *    pair's added outward acceleration follows its own contact depth.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the contact depth, zero-penetration boundary, obstacle motion, onset and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public steering planner with in-memory discs and one translated footprint, then reads its trajectories and contacts.
   * @evidence contracts/development/testing.md#independent-expectations Uses the ordinary acceleration cap, mass-normalized contact terms and closed-form speed relaxation to predict the response.
   */
  test("pins the synthetic disc response through the public crowd trajectory", (): void => {
    function point(x: number, z: number): IAutoMovieVector3 {
      return { x, y: 0, z };
    }
    function disc(
      x: number,
      goal: IAutoMovieVector3,
      z: number = 0,
      radius: number = 0.5,
    ): IAutoMovieCrowdAgent {
      return { at: point(x, z), goal, radius, speed: 1, start: 0 };
    }
    const step: number = 1 / 16384;
    const pair: IAutoMovieSteerCrowd.IProps = {
      agents: [disc(-0.375, point(-0.375, 20)), disc(0.375, point(0.375, -20))],
      start: 0,
      end: step,
      step,
    };
    const zero: IAutoMovieSteerCrowd.IPanic = { body: 0, friction: 0, speed: 1 };
    const body: IAutoMovieSteerCrowd.IPanic = { ...zero, body: 8 };
    const slip: IAutoMovieSteerCrowd.IPanic = { ...zero, friction: 6 };
    const reference: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer(pair);
    const compressed: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({ ...pair, panic: body });
    const damped: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({ ...pair, panic: slip });

    const reported: IAutoMovieCrowdAgent.IContact | undefined =
      reference.contacts[0];
    assert.ok(reference.contacts.length === 1 &&
        reported !== undefined &&
        reported.agent === 0 &&
        reported.other.kind === "agent" &&
        reported.other.index === 1 &&
        reported.time === pair.start &&
        nclose(reported.depth, 0.25, 1e-12), "ordinary steering reports the initial overlap at the first knot");
    assert.equal(reference.overlapPrefixEnd, null);

    for (const i of [0, 1]) {
      const sign: number = i === 0 ? -1 : 1;
      const without: IAutoMovieVector3 =
        reference.trajectories[i]!.at(step).velocity;
      const withBody: IAutoMovieVector3 =
        compressed.trajectories[i]!.at(step).velocity;
      const withSlip: IAutoMovieVector3 =
        damped.trajectories[i]!.at(step).velocity;
      // Ordinary steering applies its 20 m/s² cap at present overlap. The
      // position cap limits sideways drift to 1.3 * step, and relaxation
      // changes the normal acceleration by less than 0.003 over this step.
      assert.ok(nclose(without.x / step, sign * 20, 0.004), `disc ${i} receives the ordinary capped response when the option is absent`);
      // The sign follows the outward normal. The 1.3 m/s cap on each disc
      // changes penetration by at most 2.6 * step over the measured step.
      assert.ok(nclose((withBody.x - without.x) / step, sign * 2, 0.004), `disc ${i} receives 8 × 0.25 m/s² along its outward normal`);
      // Each free driving rate is ±2 m/s² at rest. The relative tangent speed
      // grows at 4 m/s², so integrating the opposing term gives 6 × 0.25 × 4 / 2.
      // The 0.02 margin covers the O(step) change in the normalized difference.
      assert.ok(nclose((withSlip.z - without.z) / step ** 2, sign * 3, 0.02), `disc ${i} receives slip damping against its tangential drive`);
    }

    const mixed: IAutoMovieSteerCrowd.IProps = {
      ...pair,
      agents: [
        disc(-0.375, point(-0.375, 20)),
        disc(0.375, point(0.375, -20)),
        disc(-0.375, point(-0.375, 70), 50, 0.375),
        disc(0.375, point(0.375, 30), 50, 0.625),
        disc(-0.53125, point(-0.53125, 120), 100),
        disc(0.53125, point(0.53125, 80), 100, 0.625),
      ],
    };
    const mixedReference: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer(mixed);
    const mixedCompressed: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({ ...mixed, panic: body });
    // The first two pairs overlap by 1 - 0.75 m. The last overlaps by
    // 1.125 - 1.0625 m. Outward acceleration is 8 times each overlap.
    for (const [index, acceleration] of [-2, 2, -2, 2, -0.5, 0.5].entries()) {
      const ordinary: number =
        mixedReference.trajectories[index]!.at(step).velocity.x;
      const compressed: number =
        mixedCompressed.trajectories[index]!.at(step).velocity.x;
      assert.ok(nclose((compressed - ordinary) / step, acceleration, 0.004), `disc ${index} receives the response for its pair's summed radius`);
    }

    const tangent: IAutoMovieSteerCrowd.IProps = {
      ...pair,
      agents: [disc(-0.5, point(-0.5, 20)), disc(0.5, point(0.5, 20))],
    };
    const touching: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer(tangent);
    const touchingWithLaw: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({
        ...tangent,
        panic: { ...body, friction: slip.friction },
      });
    for (const i of [0, 1])
      assert.ok(vclose(
          touchingWithLaw.trajectories[i]!.at(step).velocity,
          touching.trajectories[i]!.at(step).velocity,
          1e-12,
        ), `disc ${i} gains no contact velocity at zero penetration`);

    const wall: IAutoMovieSteerCrowd.IProps = {
      ...pair,
      agents: [disc(0.75, point(20, 0))],
      obstacles: [
        {
          footprint: [
            point(-0.5, -2),
            point(0.5, -2),
            point(0.5, 2),
            point(-0.5, 2),
          ],
          motion: (t: number): IAutoMovieCrowdAgent.IObstaclePlacement => ({
            position: point(0, 1.5 * t),
            yaw: 0,
          }),
        },
      ],
    };
    const wallBefore: IAutoMovieVector3 = AutoMovieEngineMotionCrowd.steer(wall)
      .trajectories[0]!.at(step).velocity;
    const wallAfter: IAutoMovieVector3 = AutoMovieEngineMotionCrowd.steer({
      ...wall,
      panic: { ...body, friction: slip.friction },
    }).trajectories[0]!.at(step).velocity;
    // The nearest face is at x=0.5. The disc starts with 0.25 m penetration
    // and -1.5 m/s relative tangent speed. Over one step the cap changes
    // penetration by at most 1.3 * step and its tangent speed by O(step).
    assert.ok(nclose((wallAfter.x - wallBefore.x) / step, 2, 0.004) &&
        nclose((wallAfter.z - wallBefore.z) / step, 2.25, 0.004), "the wall pushes outward and its translation pulls the contact along");

    const solo: IAutoMovieSteerCrowd.IProps = {
      agents: [disc(0, point(20, 0))],
      start: 1,
      end: 1.5,
      step: 1 / 64,
    };
    const onset: number = 1 + 25 / 128;
    const prefix: IAutoMovieCrowdAgent.ITrajectory =
      AutoMovieEngineMotionCrowd.steer({ ...solo, end: onset }).trajectories[0]!;
    const switched: IAutoMovieCrowdAgent.ITrajectory =
      AutoMovieEngineMotionCrowd.steer({
        ...solo,
        panic: { ...zero, speed: 1.2, start: onset },
      }).trajectories[0]!;
    for (const t of [onset, onset - 1 / 256, solo.start])
      assert.ok(vclose(switched.at(t).position, prefix.at(t).position, 1e-12) &&
          vclose(switched.at(t).velocity, prefix.at(t).velocity, 1e-12), `the law preserves the pre-onset state at second ${t}`);
    const expected: number =
      1.2 + (1 - Math.exp(-2 * (onset - solo.start)) - 1.2) *
        Math.exp(-2 * (solo.end - onset));
    assert.ok(nclose(switched.at(solo.end).velocity.x, expected, 1e-7), "the suffix relaxes toward the new speed with a 0.5 s time constant");

    const ignored: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer(
      {
        ...pair,
        panic: { ...body, speed: 1.2, start: pair.end },
      },
    );
    for (const i of [0, 1])
      for (const t of [pair.start, step / 2, pair.end])
        assert.ok(vclose(
            ignored.trajectories[i]!.at(t).position,
            reference.trajectories[i]!.at(t).position,
            1e-12,
          ) &&
            vclose(
              ignored.trajectories[i]!.at(t).velocity,
              reference.trajectories[i]!.at(t).velocity,
              1e-12,
            ), `an onset at the end preserves disc ${i} at second ${t}`);

    for (const panic of [
      { ...zero, body: -1 },
      { ...zero, friction: -1 },
      { ...zero, speed: 0 },
    ])
      assert.ok(throwsError(
          () => AutoMovieEngineMotionCrowd.steer({ ...solo, panic }),
          "contact requires",
        ), `refuses coefficients ${panic.body}, ${panic.friction} at speed ${panic.speed}`);

    const tick: number = 1 / 8;
    const footprint: readonly IAutoMovieVector3[] = [
      point(-1 / 8, -1 / 2),
      point(1 / 8, -1 / 2),
      point(1 / 8, 1 / 2),
      point(-1 / 8, 1 / 2),
    ];
    const { contacts }: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer({
        agents: [1 / 2, 10, 0, 1 / 4].map(
          (x: number): IAutoMovieCrowdAgent => ({
            ...disc(x, point(x, 0)),
            start: 2,
          }),
        ),
        obstacles: [
          { footprint },
          {
            footprint,
            motion: (t: number): IAutoMovieCrowdAgent.IObstaclePlacement => ({
              position: point(
                t === tick ||
                  (3 * tick <= t && t <= 4 * tick) ||
                  (7 * tick <= t && t <= 8 * tick)
                  ? 0
                  : 20,
                0,
              ),
              yaw: 0,
            }),
          },
        ],
        start: 0,
        end: 8 * tick,
        step: tick,
      });
    const expectedContacts: readonly (readonly [
      number,
      IAutoMovieCrowdAgent.IContactOther["kind"],
      number,
      number,
      number,
    ])[] = [
      [0, "agent", 2, 0, 1 / 2],
      [0, "agent", 3, 0, 3 / 4],
      [0, "obstacle", 0, 0, 1 / 8],
      [2, "agent", 3, 0, 3 / 4],
      [2, "obstacle", 0, 0, 5 / 8],
      [3, "obstacle", 0, 0, 3 / 8],
      [0, "obstacle", 1, 3 * tick, 1 / 8],
      [2, "obstacle", 1, 3 * tick, 5 / 8],
      [3, "obstacle", 1, 3 * tick, 3 / 8],
      [0, "obstacle", 1, 7 * tick, 1 / 8],
      [2, "obstacle", 1, 7 * tick, 5 / 8],
      [3, "obstacle", 1, 7 * tick, 3 / 8],
    ];
    assert.ok(contacts.length === expectedContacts.length &&
        contacts.every(({ agent, other, time, depth }, index): boolean => {
          const [a, kind, b, onset, penetration] = expectedContacts[index]!;
          return (
            agent === a &&
            other.kind === kind &&
            other.index === b &&
            nclose(time, onset, 1e-12) &&
            nclose(depth, penetration, 1e-12)
          );
        }), "overlap confirmation preserves input order, onset and re-entry");
  });

  /**
   * Walkers yield to a moving obstacle whichever way it comes: it may overtake
   * them from behind, meet them head-on or cross their way. Every walker stays
   * outside its grown footprint, steps aside, and returns to its lane once it has
   * passed.
   *
   * The obstacle is a carriage's 1.8 by 4.4 m box grown by a 0.2 m clearance. It
   * sets off at 0.6 m/s² to a 2.4 m/s cruise, as #4024 reports. Four walkers of
   * Fruin's 0.305 m half-breadth walk 30 m up their lanes at 1 m/s, staggered 2 m
   * apart.
   *
   * Scenarios:
   *
   * 1. The carriage starts 14 m behind them, overtakes them, and brakes to rest at
   *    the end of a 60 m trajectory.
   * 2. The carriage meets them head-on from 40 m ahead.
   * 3. The carriage crosses their street at right angles 12 m up it, as the walkers
   *    reach that line.
   *
   * In each, the walker's disc keeps the clearance from the carriage's box at
   * every 0.1 s sample, and every walker is back within 0.3 m of its lane at 30
   * s. When the carriage comes along the street, every walker also steps more
   * than 0.3 m from its lane at some sample. A crossing walker may yield by
   * slowing instead.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs `AutoMovieEngineMotionCrowd` with a moving `IObstacle`. It measures each trajectory against the box placed by the same closed-form motion, independently of the pass. A pass that steers walkers only by the push along the predicted contact normal drives them forward, ahead of an obstacle that is faster than they are. That pass fails the overtaking and head-on gaps, which is the reported defect.
   * @evidence contracts/development/testing.md#independent-expectations The clearance, the box, the speeds and the lanes are #4024's acceptance. The gap is the distance to the ungrown box less the walker's radius, computed here from the rectangle. The 0.3 m aside and return bounds are the issue's.
   * @evidence contracts/development/common.md#meaningful-documentation A carriage overtakes, meets or crosses the walkers' route. The measured speed and clearance bounds check those approaches independently.
   */
  test("walkers yield to a moving obstacle whichever way it comes", (): void => {
    const PERSON: number = 0.305;
    const CLEARANCE: number = 0.2;
    const HALF_WIDTH: number = 0.9;
    const HALF_LENGTH: number = 2.2;
    const lanes: readonly number[] = [-0.4, 0.3, 0.5, -0.2];
    const findings: string[] = [];
    const acceleration: number = 0.6;
    const cruise: number = 2.4;
    const ramp: number = cruise / acceleration;
    const rampDistance: number = (acceleration * ramp * ramp) / 2;

    // The carriage's footprint grown by the clearance: its own x to the left, z ahead.
    const grown: IAutoMovieVector3[] = [
      { x: -HALF_WIDTH - CLEARANCE, y: 0, z: -HALF_LENGTH - CLEARANCE },
      { x: HALF_WIDTH + CLEARANCE, y: 0, z: -HALF_LENGTH - CLEARANCE },
      { x: HALF_WIDTH + CLEARANCE, y: 0, z: HALF_LENGTH + CLEARANCE },
      { x: -HALF_WIDTH - CLEARANCE, y: 0, z: HALF_LENGTH + CLEARANCE },
    ];

    for (const approach of [
      {
        name: "overtaking from behind",
        start: { x: 0, z: -14 },
        yaw: 0,
        length: 60,
        parts: true,
      },
      {
        name: "head-on",
        start: { x: 0, z: 40 },
        yaw: 180,
        length: null,
        parts: true,
      },
      {
        name: "crossing",
        start: { x: -20, z: 12 },
        yaw: 90,
        length: null,
        parts: false,
      },
    ] as const) {
      const heading: { x: number; z: number } = {
        x: Math.sin((approach.yaw * Math.PI) / 180),
        z: Math.cos((approach.yaw * Math.PI) / 180),
      };
      const terminal: { start: number; length: number } | null =
        approach.length === null
          ? null
          : {
              start: ramp + (approach.length - 2 * rampDistance) / cruise,
              length: approach.length,
            };
      function place(seconds: number): IAutoMovieVector3 {
        const s: number = travelled(seconds, terminal);
        return {
          x: approach.start.x + heading.x * s,
          y: 0,
          z: approach.start.z + heading.z * s,
        };
      }
      const result: IAutoMovieSteerCrowd.IResult =
        AutoMovieEngineMotionCrowd.steer({
          agents: lanes.map(
            (x: number, k: number): IAutoMovieCrowdAgent => ({
              at: { x, y: 0, z: 2 * k },
              goal: { x, y: 0, z: 2 * k + 30 },
              radius: PERSON,
              speed: 1,
              start: 0,
            }),
          ),
          obstacles: [
            {
              footprint: grown,
              motion: (
                seconds: number,
              ): { position: IAutoMovieVector3; yaw: number } => ({
                position: place(seconds),
                yaw: approach.yaw,
              }),
            },
          ],
          start: 0,
          end: 30,
        });

      let least: number = Infinity;
      result.trajectories.forEach(
        (trajectory: IAutoMovieCrowdAgent.ITrajectory, k: number): void => {
          let aside: number = 0;
          for (let i: number = 0; i <= 300; ++i) {
            const at: IAutoMovieVector3 = trajectory.at(i * 0.1).position;
            const centre: IAutoMovieVector3 = place(i * 0.1);
            // The walker in the carriage's frame: across and along its heading.
            const dx: number = at.x - centre.x;
            const dz: number = at.z - centre.z;
            const across: number = dx * heading.z - dz * heading.x;
            const along: number = dx * heading.x + dz * heading.z;
            least = Math.min(
              least,
              Math.hypot(
                Math.max(Math.abs(across) - HALF_WIDTH, 0),
                Math.max(Math.abs(along) - HALF_LENGTH, 0),
              ) - PERSON,
            );
            aside = Math.max(aside, Math.abs(at.x - lanes[k]!));
          }
          if (approach.parts && !(aside > 0.3))
            findings.push(
              `${approach.name}: walker ${k} strays at most ${aside.toFixed(3)} m from its lane`,
            );
          const back: number = Math.abs(trajectory.at(30).position.x - lanes[k]!);
          if (!(back <= 0.3))
            findings.push(
              `${approach.name}: walker ${k} ends ${back.toFixed(3)} m from its lane`,
            );
        },
      );
      if (!(least >= CLEARANCE - 1e-6))
        findings.push(
          `${approach.name}: the closest walker came ${least.toFixed(3)} m from the box, ${CLEARANCE} m required`,
        );
    }
    assert.deepEqual(findings, [], "walkers yield to a moving carriage");

    /** Read the acceleration, cruise and optional rest-to-rest carriage trajectory. */
    function travelled(
      seconds: number,
      terminal: { start: number; length: number } | null,
    ): number {
      const t: number = Math.max(0, seconds);
      if (t <= ramp) return (acceleration * t * t) / 2;
      if (terminal !== null && t >= terminal.start) {
        const remaining: number = Math.max(0, terminal.start + ramp - t);
        return terminal.length - (acceleration * remaining * remaining) / 2;
      }
      return rampDistance + cruise * (t - ramp);
    }
  });

  /**
   * Motion callback reads of an unreached moving obstacle stay on the planning clock.
   *
   * Scenarios:
   *
   * 1. A box far outside the walker's steering horizon moves without changing
   *    the walker's position, velocity or contacts.
   * 2. One integration step reads the box at the initial, two middle and two
   *    final stages, with both neighbouring velocity reads at each stage. It
   *    then reads the initial and final contact knots. Playback reads no motion.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls native crowd steering with and without one moving box, samples the two trajectories and observes the typed placement callback's complete clock.
   * @evidence contracts/development/testing.md#independent-expectations At a distance above 90 m the box is beyond the reach of the one-second horizon even with the walker's speed cap and the box moving at 1 m/s. The stages follow one Runge–Kutta step and its retained end derivative. Velocity uses a centred millisecond difference, and reported contacts use the two retained knots.
   * @evidence contracts/development/common.md#meaningful-documentation Names the far obstacle, integration and contact clocks, and playback without new obstacle reads.
   */
  test("motion callback reads of an unreached moving obstacle stay on the planning clock", (): void => {
    const step: number = 0.25;
    const props: IAutoMovieSteerCrowd.IProps = {
      agents: [
        {
          at: { x: 0, y: 0, z: 0 },
          goal: { x: 0, y: 0, z: 10 },
          radius: 0.3,
          speed: 1,
          start: 0,
        },
      ],
      start: 0,
      end: step,
      step,
      law: { horizon: 1, relaxation: 0.5 },
    };
    const reads: number[] = [];
    const clear: IAutoMovieSteerCrowd.IResult =
      AutoMovieEngineMotionCrowd.steer(props);
    const far: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer({
      ...props,
      obstacles: [
        {
          footprint: [
            { x: -1, y: 0, z: -1 },
            { x: 1, y: 0, z: -1 },
            { x: 1, y: 0, z: 1 },
            { x: -1, y: 0, z: 1 },
          ],
          motion: (time: number): IAutoMovieCrowdAgent.IObstaclePlacement => {
            reads.push(time);
            return { position: { x: 100 + time, y: 0, z: 0 }, yaw: 0 };
          },
        },
      ],
    });
    const expected: number[] = [0, step / 2, step / 2, step, step].flatMap(
      (time: number): number[] => [time, time - 0.0005, time + 0.0005],
    );
    expected.push(0, step);
    assert.deepEqual(reads.length, expected.length, "one obstacle read sequence");
    assert.ok(reads.every((time, index) => nclose(time, expected[index]!, 1e-14)), "stage positions, centred velocities and contact knots in order");

    for (const time of [0, step / 2, step, step / 2]) {
      const unobstructed: IAutoMovieCrowdAgent.ITrajectorySample =
        clear.trajectories[0]!.at(time);
      const distant: IAutoMovieCrowdAgent.ITrajectorySample =
        far.trajectories[0]!.at(time);
      assert.ok(vclose(distant.position, unobstructed.position, 1e-12) &&
          vclose(distant.velocity, unobstructed.velocity, 1e-12), `distant obstacle leaves the trajectory at ${time}s clear`);
    }
    assert.deepEqual(far.contacts, [], "no distant obstacle contact");
    assert.deepEqual(reads.length, expected.length, "playback keeps the preparation reads");
  });
});
