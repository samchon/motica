import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionFlight, type AutoMovieEngineMotionCrowd, type IAutoMovieEngineMotionPlan } from "@automovie/engine";
import type { AutoMovieMotionFlock } from "../../../entity/AutoMovieMotionFlock";
import { birds as flockBirds } from "./birds";
import { plan as flockPlan } from "./plan";
import { school as flockSchool } from "./school";
import { swarm as flockSwarm } from "./swarm";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Pins each flock variant's choices on the same pair of starting marks.
 *
 * Scenarios:
 *
 * 1. The birds take the guide's moving target and nonzero film window.
 * 2. The school routes its two water heights to the flock plan.
 * 3. The swarm suppresses alignment while retaining the attraction radius.
 * 4. Member order and seeded poses survive shuffled reads and a second plan.
 * 5. The swarm accepts equal repulsion and attraction and rejects less attraction.
 */
describe("entity flock variants", () => {
  test("pins each flock variant's choices on the same pair of starting marks", () => {
    const common: AutoMovieEngineMotionCrowd.IFlock = {
      agents: [
        { at: { x: -2, y: 0.05, z: 1 }, velocity: { x: 0, y: -1, z: 1 } },
        { at: { x: 0, y: 0.95, z: 1 }, velocity: { x: 1, y: 1, z: 0 } },
      ],
      repulsion: 0.25,
      orientation: 3,
      attraction: 4,
      speed: 1,
      turn: 90,
      vision: 360,
      noise: 2,
      seed: "flock-variants",
      start: 8,
      end: 9,
    };
    const flight: ReturnType<typeof AutoMovieEngineMotionFlight.prepare> =
      AutoMovieEngineMotionFlight.prepare({
        start: {
          position: { x: 2, y: 1, z: 3 },
          heading: 0,
          climb: 0,
          speed: 2,
          time: 8,
        },
        legs: [{ type: "climb", length: 2, angle: 0, speed: 2 }],
        acceleration: 1,
        deceleration: 1,
      });
    if (!flight.success) throw new Error(flight.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));

    const { start, end, orientation, ...swarm }: AutoMovieEngineMotionCrowd.IFlock =
      common;
    const birds: AutoMovieMotionFlock.IBirds = {
      ...swarm,
      orientation,
      guide: flight.value,
    };
    const cases: IVariant[] = [
      {
        name: "birds",
        actual: flockBirds(birds),
        expected: flockPlan({
          ...common,
          goal: (t) => flight.value.at(t).transform.position,
        }),
      },
      {
        name: "school",
        actual: flockSchool({ ...common, bottom: 0, surface: 1 }),
        expected: flockPlan({ ...common, floor: 0, ceiling: 1 }),
      },
      {
        name: "swarm",
        actual: flockSwarm({ ...swarm, start, end }),
        expected: flockPlan({
          ...common,
          orientation: common.repulsion,
        }),
      },
    ];

    for (const { name, actual, expected } of cases) {
      if (!actual.success) throw new Error(`${name}: ${actual.errors.map(({ path, reason }) => path + ": " + reason).join("\n")}`);
      if (!expected.success) throw new Error(expected.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
      equals(`${name} member count`, actual.value.agents.length, 2);
      for (const [index, plan] of actual.value.agents.entries()) {
        const reference: IAutoMovieEngineMotionPlan = expected.value.agents[index]!;
        predicate(
          `${name} member ${index} uses its starting mark and film window`,
          nclose(plan.start, 8, 1e-9) &&
            nclose(plan.end, 9, 1e-9) &&
            vclose(plan.at(8).transform.position, common.agents[index]!.at, 1e-9),
        );
        for (const t of [8.8, 8.3, 8.55, 8.8])
          predicate(
            `${name} member ${index} routes the authored variant at ${t}`,
            vclose(plan.at(t).transform.position, reference.at(t).transform.position, 1e-9),
          );
      }
    }

    const admitted: AutoMovieMotionFlock.IResult = flockSwarm({
      ...swarm,
      start,
      end,
      attraction: common.repulsion,
    });
    const refused: AutoMovieMotionFlock.IResult = flockSwarm({
      ...swarm,
      start,
      end,
      attraction: common.repulsion / 2,
    });
    predicate(
      "the collapsed alignment zone can meet attraction",
      admitted.success,
    );
    predicate(
      "a shorter attraction zone reports its axis",
      !refused.success && refused.errors[0]!.cause === "zones" && refused.errors[0]!.axis === "attraction",
    );
  });


  /** One template and the explicit public call that specifies its decisions. */
  interface IVariant {
    name: string;
    actual: AutoMovieMotionFlock.IResult;
    expected: AutoMovieMotionFlock.IResult;
  }
});

/**
 * The group template exposes its members and their film interval.
 *
 * Scenarios:
 * 1. A one-member school produces a plan starting at the requested film second.
 * 2. An empty school returns the kernel's actionable refusal.
 */
describe("flock plan", () => {
  test("pins each flock variant's choices on the same pair of starting marks", () => {
    const props = {
      agents: [{ at: { x: 1, y: 2, z: 3 }, velocity: { x: 0, y: 0, z: 1 } }],
      repulsion: 1,
      orientation: 2,
      attraction: 4,
      speed: 1,
      turn: 90,
      vision: 360,
      noise: 0,
      seed: "take",
      start: 9,
      end: 10,
    };
    const result = flockPlan(props);
    if (!result.success) throw new Error(result.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    predicate(
      "member and cue",
      result.value.agents.length === 1 &&
        result.value.agents[0]!.start === 9 &&
        result.value.agents[0]!.end === 10,
    );
    const empty = flockPlan({ ...props, agents: [] });
    predicate(
      "empty group",
      !empty.success && empty.errors[0]!.cause === "agents" && empty.errors[0]!.axis === "agents",
    );
  });
});
