import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionFrameSample } from "@automovie/interface";
import type { AutoMovieMotionJellyfish } from "../../../entity/AutoMovieMotionJellyfish";
import type { AutoMovieMotionSquid } from "../../../entity/AutoMovieMotionSquid";
import { pulse as jellyfishPulse } from "./pulse";
import { jet as squidJet } from "../squid-motion/jet";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Stage bell and mantle pulses on authored straight world courses.
 *
 * Scenarios:
 * 1. Two pulses publish written contraction, refill and coast times. The
 *    deformation channel reaches full closure at refill and opens at coast.
 * 2. Each body faces and advances along its authored course, with holds
 *    outside the plan and pose replay after out-of-order reads.
 * 3. Refill may consume all remaining time. A refill just beyond that limit
 *    is refused on the refill axis by both templates.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the pulse cues, forward course, endpoint holds and refill boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates the public jellyfish and squid plans at film seconds and passes matching refill inputs across the boundary.
 * @evidence contracts/development/testing.md#independent-expectations The written two-second pulse and its quarter shares give the contraction and refill keys. The authored axis and closed and open cue values give the pose and deformation checks.
 */
describe("entity aquatic jets", () => {
  test("stage bell and mantle pulses on authored straight world courses", () => {
    const bell: AutoMovieMotionJellyfish.IPulse = {
      radius: 0.1,
      depth: 0.08,
      opening: 0.04,
      mass: 1,
      drag: 1,
      period: 2,
      contraction: 0.25,
      refill: 0.25,
      closing: 0.4,
      start: 4,
      count: 2,
      origin: { x: 1, y: -2, z: 3 },
      direction: { x: 0, y: 1, z: 0 },
    };
    const mantle: AutoMovieMotionSquid.IJet = {
      ...bell,
      radius: 0.07,
      depth: 0.25,
      opening: 0.025,
      direction: { x: 1, y: 0, z: 0 },
    };
    const rows = [
      {
        name: "jellyfish",
        prepare: jellyfishPulse,
        props: bell,
        axis: "y",
      },
      {
        name: "squid",
        prepare: squidJet,
        props: mantle,
        axis: "x",
      },
    ] as const;
    const labels: string[] = [
      "contract0",
      "refill0",
      "coast0",
      "contract1",
      "refill1",
      "coast1",
    ];
    const seconds: readonly number[] = [4, 4.5, 5, 6, 6.5, 7];
    for (const { name, prepare, props, axis } of rows) {
      const result: ReturnType<typeof prepare> = prepare(props);
      if (!result.success) throw new Error(result.errors.map(({ reason }) => reason).join("\n"));
      const plan: typeof result.value = result.value;
      equals(
        `${name} pulse cues`,
        plan.instants.map(({ label }): string => label),
        labels,
      );
      predicate(
        `${name} pulse times and excursion follows the authored shares`,
        nclose(plan.start, 4) &&
          nclose(plan.end, 8) &&
          seconds.every((t, i): boolean => nclose(plan.instants[i]!.time, t)) &&
          nclose(plan.closing(4.5), 1) && nclose(plan.closing(5), 0) &&
          nclose(plan.closing(6.5), 1) && nclose(plan.closing(7), 0),
      );

      const entry: IAutoMovieMotionFrameSample = plan.at(4);
      const middle: IAutoMovieMotionFrameSample = plan.at(5.5);
      const finish: IAutoMovieMotionFrameSample = plan.at(8);
      const replay: IAutoMovieMotionFrameSample = plan.at(5.5);
      predicate(
        `${name} faces and advances along its course`,
        vclose(entry.transform.position, props.origin) &&
          vclose(
            AutoMovieEngineQuaternion.rotateVector(middle.transform.rotation, {
              x: 0,
              y: 0,
              z: 1,
            }),
            props.direction,
          ) &&
          middle.transform.position[axis] > props.origin[axis] &&
          finish.transform.position[axis] > middle.transform.position[axis] &&
          vclose(finish.transform.position, {
            ...props.origin,
            [axis]: finish.transform.position[axis],
          }),
      );
      predicate(
        `${name} holds endpoints and replays its pose`,
        vclose(plan.at(3).transform.position, entry.transform.position) &&
          vclose(plan.at(9).transform.position, finish.transform.position) &&
          vclose(replay.transform.position, middle.transform.position) &&
          qclose(replay.transform.rotation, middle.transform.rotation),
      );

      const fullRefill: ReturnType<typeof prepare> = prepare({
        ...props,
        refill: 0.75,
      });
      const overrun: ReturnType<typeof prepare> = prepare({
        ...props,
        refill: 0.751,
      });
      predicate(
        `${name} admits a refill through the end of the pulse and refuses an overrun`,
        fullRefill.success && !overrun.success &&
          overrun.errors.some(({ axis }) => axis === "refill"),
      );
    }
  });
});
