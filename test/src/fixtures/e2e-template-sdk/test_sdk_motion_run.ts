import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanPerformance,
} from "@automovie/motions";
import { TestValidator } from "@nestia/e2e";

import { sdkAssertTake } from "./internal/sdkAssertTake";
import { sdkBody } from "./internal/sdkBody";

/**
 * An SDK consumer runs shipped motions through the package entries alone:
 * prepare a body, chain shipped actions and read the performance by time.
 *
 * Scenarios:
 *
 * 1. A trained performer at the origin facing +Z stands 0.5 s, walks to
 *    (0, 0, 2) and stands 0.5 s: the segments are `stand`, `walk`, `stand` in
 *    that order, and the root at the take's end lies within 0.2 m of the goal
 *    on the floor plane.
 * 2. Every pose read at 30 fps is the same in forward, reverse and shuffled
 *    order, the shipped verdict report is clean, and the real-time ratio is
 *    printed.
 * 3. A stand with a sway of -0.01 m is refused by the performance with an
 *    `IAutoMovieMotionError` returned from preparation, naming its kind,
 *    axis and fix.
 */
export function test_sdk_motion_run(): void {
  const body: IAutoMovieMotionHumanBody = sdkBody("a");
  const input = (
    composition: IAutoMovieMotionHumanPerformance.IInput["composition"],
  ): IAutoMovieMotionHumanPerformance.IInput => ({
    seed: "sdk-run",
    performers: [
      {
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition,
  });

  const started: number = performance.now();
  const take: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance(
      input(
        AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.5 },
            anchor: "wait",
          })
          .play({
            name: "walk",
            template: AutoMovieMotionHumanGait.walk,
            params: { to: { x: 0, y: 0, z: 2 } },
            anchor: "cross",
          })
          .play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 0.5 },
            anchor: "arrive",
          }).node,
      ),
    );
  const prepared: number = performance.now() - started;

  const segments: readonly IAutoMovieMotionHumanSegment[] = take.segments("a");
  TestValidator.equals(
    "the take plays stand, walk, stand",
    segments.map(
      (segment: IAutoMovieMotionHumanSegment): string => segment.name,
    ),
    ["stand", "walk", "stand"],
  );
  const end: IAutoMovieVector3 | undefined = take.pose("a")(take.end).root
    ?.translation;
  TestValidator.predicate(
    `the performer ends within 0.2 m of the walk's goal: ${JSON.stringify(end)}`,
    end !== undefined && Math.hypot(end.x, end.z - 2) < 0.2,
  );
  sdkAssertTake("stand, walk, stand", take, prepared);

  const refused = AutoMovieMotionHumanPerformance.prepare(
    input(
      AutoMovieMotionHumanChain.subject("a").play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 1, sway: -0.01 },
      }).node,
    ),
  );
  const refusal = refused.success ? undefined : refused.errors[0];
  TestValidator.predicate(
    "a negative sway is refused with its kind, axis and fix",
    refusal !== undefined &&
      refusal.kind === "parameter" &&
      refusal.axis === "sway" &&
      refusal.fix.length !== 0,
  );
}
