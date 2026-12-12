import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeSeesaw } from "../../architecture/AutoMovieArchetypeSeesaw";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { UNIT_SCALE } from "./UNIT_SCALE";
import { X_AXIS } from "./X_AXIS";

/**
 * A seesaw rocked by its riders' push-offs on the ride's clock: the beam model
 * (`createSeesaw.beam`) turns about the pivot axis, positive lowering the front
 * end at `+z`.
 *
 * The beam is held level while the riders sit, then let go at settle: its front
 * end drops to the ground, the rest angle whose sine is the pivot height over
 * half the beam. Each push-off is a rider's legs driving the low end up: the
 * beam turns from that limit to the other one over `swing` seconds on a
 * minimum-jerk profile, so it leaves and reaches each end at rest.
 *
 * @param seesaw The installed seesaw post.
 * @param placement Its world placement.
 * @param ride The push-off seconds and each rock's duration.
 * @returns The beam's angle, its frame and the low end at each ride second.
 * Out-of-order push-offs and gaps shorter than one rock produce a finding.
 */
export function rideSeesaw(
  seesaw: AutoMovieArchetype<
    AutoMovieArchetypeSeesaw.Affordance,
    AutoMovieArchetypeSeesaw.Dimension
  >,
  placement: IAutoMovieTransform,
  ride: AutoMovieArchetypeSeesaw.IRideParams,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSeesaw.IRideResult> {
  const limit: number =
    Math.asin(seesaw.dimensions.pivot! / (seesaw.dimensions.length! / 2)) /
    AutoMovieEngineQuaternion.DEG2RAD;
  for (const [index, at] of ride.pushes.entries()) {
    const before: number = index === 0 ? ride.settle : ride.pushes[index - 1]!;
    if (at < before + ride.swing || ride.swing <= 0)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype: "seesaw",
        axis: "pushes",
        value: ride.pushes,
        feasible: null,
        reason: "each push-off starts after the previous rock has ended",
        fix: "space the push-offs at least one rock apart",
      });
  }
  const { share: eased }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const rock: (angleDeg: number) => IAutoMovieTransform["rotation"] =
    AutoMovieEngineQuaternion.prepareAxisAngle(X_AXIS);
  function angle(t: number): number {
    // Held level until it is let go, the front end then drops to the ground.
    if (t <= ride.settle) return 0;
    const drop: number = eased((t - ride.settle) / ride.swing);
    if (drop < 1) return limit * drop;
    let from: number = limit;
    for (const at of ride.pushes) {
      if (t <= at) break;
      const share: number = eased((t - at) / ride.swing);
      const to: number = -from;
      if (share < 1) return from + (to - from) * share;
      from = to;
    }
    return from;
  }
  const value: AutoMovieArchetypeSeesaw.IRideResult = {
    limit,
    angle,
    beam: (t: number): IAutoMovieTransform =>
      AutoMovieArchetypeFrame.compose(placement, {
        scale: UNIT_SCALE,
        translation: { x: 0, y: seesaw.dimensions.pivot!, z: 0 },
        rotation: rock(angle(t)),
      }),
  };
  return { success: true, value };
}
