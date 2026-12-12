import { AutoMovieEngineMotionSampling, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanClearance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_FOOT_BEARING } from "../foot-support/HUMAN_FOOT_BEARING";
import type { IHumanClearancePath } from "../pose-clearance/IHumanClearancePath";
import { prepareHumanClearancePath } from "../pose-clearance/prepareHumanClearancePath";
import type { IHumanFramePrepared } from "./IHumanFramePrepared";
import type { IClimbStairsFeetSwing } from "./prepare-climb-stairs-feet/IClimbStairsFeetSwing";

/**
 * Prepare a stair climb's swings (`climbStairs`): each swinging foot takes the
 * shortest path over the flight's profile (`AutoMovieMotionHumanClearance`),
 * travelled on minimum-jerk progress. It first moves past the floor's contact
 * height along the vertical through its print, traverses the prepared profile
 * with a flat sole, and lowers vertically onto the receiving print. The
 * departure and arrival retain a share of toe rocker only during those
 * vertical spans. Each span joins at rest.
 * Parameter framed: The flight's frame, its local +Z along the climb.
 * Parameter required: The least ankle height along the flight for a foot.
 * Returns: The swing between the foot's two placements, read at its ratio in
 * [0, 1].
 */
export function prepareClimbStairsSwing(
  framed: IHumanFramePrepared,
  required: (z: number) => number,
): IClimbStairsFeetSwing {
  const ease: (u: number) => number =
    AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  return (a, b) => {
    const from: IAutoMovieVector3 = framed.local(a.ankle);
    const to: IAutoMovieVector3 = framed.local(b.ankle);
    const lift: number = Math.max(HUMAN_FOOT_BEARING, required(from.z) - a.ankle.y);
    const lower: number = Math.max(HUMAN_FOOT_BEARING, required(to.z) - b.ankle.y);
    const clearFrom: number = a.ankle.y + lift;
    const clearTo: number = b.ankle.y + lower;
    const path: IHumanClearancePath = prepareHumanClearancePath(
      { z: from.z, y: clearFrom },
      { z: to.z, y: clearTo },
      required,
    );
    const forward: number = to.z - from.z;
    const turn = AutoMovieEngineQuaternion.prepareSlerp(a.rotation, b.rotation);
    const traverse: number = AutoMovieEngineVector3.distance(
      { ...from, y: clearFrom }, { ...to, y: clearTo },
    );
    const total: number = lift + traverse + lower;
    const lifted: number = lift / total;
    const crossed: number = (lift + traverse) / total;
    function read(input: number): ReturnType<IClimbStairsFeetSwing.IRead> {
      const ratio: number = Math.max(0, Math.min(1, input));
      if (ratio <= lifted) {
        const share: number = ease(ratio / lifted);
        return {
          placement: { ankle: framed.point({ ...from, y: a.ankle.y + lift * share }), rotation: turn(share) },
          rocker: 1 - share,
        };
      }
      if (ratio >= crossed) {
        const share: number = ease((ratio - crossed) / (1 - crossed));
        return {
          placement: { ankle: framed.point({ ...to, y: clearTo - lower * share }), rotation: b.rotation },
          rocker: share,
        };
      }
      const progress: number = ease((ratio - lifted) / (crossed - lifted));
      const at: IAutoMovieMotionHumanClearance.IPoint = path(progress);
      const across: number = forward === 0 ? progress : (at.z - from.z) / forward;
      return { placement: {
        ankle: framed.point({ x: from.x + (to.x - from.x) * across, y: at.y, z: at.z }),
        rotation: b.rotation,
      }, rocker: 0 };
    }
    return Object.assign(read, { breaks: [lifted, crossed] });
  };
}
