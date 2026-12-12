import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionFrameSample, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionFrog } from "../../../legged/AutoMovieMotionFrog";
import { hop as frogHop } from "./hop";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Stage two frog hops from one authored ground point.
 *
 * Scenarios:
 * 1. The plan publishes touchdown, takeoff and apex events for both hops and
 *    ends on the following touchdown. Both stances bear on the same point.
 * 2. The apex preserves the authored rise and replays after shuffled reads
 *    without querying the ground again.
 * 3. A positive step distance reports the fixed-point travel limit.
 */
describe("legged frog hop", () => {
  test("stage two frog hops from one authored ground point", () => {
    let groundReads: number = 0;
    const props: AutoMovieMotionFrog.IHop = {
      mass: 0.1,
      stiffness: 100,
      leg: 0.12,
      apex: 0.08,
      distance: 0,
      count: 2,
      origin: { x: 1, y: -1, z: 2 },
      ground: (): number => {
        ++groundReads;
        return 0.25;
      },
    };
    const result: ReturnType<typeof frogHop> =
      frogHop(props);
    if (!result.success) throw new Error(result.errors.map(({ reason }) => reason).join("\n"));

    const plan: typeof result.value = result.value;
    const preparedReads: number = groundReads;
    equals(
      "the two hops publish all transitions through the final touchdown",
      plan.instants.map(({ label }): string => label),
      [
        "touchdown1",
        "takeoff1",
        "apex1",
        "touchdown2",
        "takeoff2",
        "apex2",
        "touchdown3",
      ],
    );
    equals("one bearing window per hop", plan.hops.length, 2);
    predicate(
      "plan bounds are the first and final touchdowns",
      plan.start === 0 &&
        nclose(plan.instants[0]!.time, 0) &&
        nclose(plan.instants[6]!.time, plan.end) &&
        plan.at(plan.end).velocity.y < 0,
    );
    const foot: IAutoMovieVector3 = { x: 1, y: 0.25, z: 2 };
    for (const [index, hop] of plan.hops.entries()) {
      const event: number = 3 * index;
      const nextTouchdown: number = plan.instants[event + 3]!.time;
      predicate(
        "hop " + (index + 1) + " bears only from touchdown to takeoff",
        nclose(hop.stance.start, plan.instants[event]!.time) &&
          nclose(hop.stance.end, plan.instants[event + 1]!.time) &&
          nclose(hop.apex.time, plan.instants[event + 2]!.time) &&
          hop.stance.start < hop.stance.end &&
          hop.stance.end < hop.apex.time &&
          hop.apex.time < nextTouchdown &&
          vclose(hop.foot, foot),
      );
      predicate(
        "hop " + (index + 1) + " reaches the authored apex above the support",
        vclose(plan.at(hop.apex.time).transform.position, { x: 1, y: 0.45, z: 2 }),
      );
    }

    const apexTime: number = plan.hops[0]!.apex.time;
    const apex: IAutoMovieMotionFrameSample = plan.at(apexTime);
    plan.at(plan.end);
    plan.leg(plan.hops[1]!.stance.start);
    plan.at(plan.start);
    const replay: IAutoMovieMotionFrameSample = plan.at(apexTime);
    predicate(
      "the apex replays without reading the ground during sampling",
      vclose(replay.transform.position, apex.transform.position) &&
        qclose(replay.transform.rotation, apex.transform.rotation) &&
        vclose(replay.velocity, apex.velocity) &&
        preparedReads === 1 &&
        groundReads === preparedReads,
    );

    const refused: ReturnType<typeof frogHop> =
      frogHop({ ...props, distance: 0.001 });
    predicate(
      "a traveling hop reports that only zero distance is admitted",
      !refused.success &&
        refused.errors.some((error) =>
          error.cause === "distance" &&
          error.axis === "distance" &&
          error.value === 0.001 &&
          error.feasible?.kind === "range" &&
          error.feasible.minimum === 0 &&
          error.feasible.maximum === 0,
        ),
    );
  });
});
