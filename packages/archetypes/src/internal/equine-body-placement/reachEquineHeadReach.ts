import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import type { IEquineHeadReachTurn } from "./IEquineHeadReachTurn";
import { toBodyEquineHeadReach } from "./toBodyEquineHeadReach";
import { turnEquineHeadReach } from "./turnEquineHeadReach";

/**
 * Bring the muzzle's surface to a target, short of it by a clearance.
 * @param bars The current bars.
 * @param target The target, model space.
 * @param gap The held clearance, metres, nonnegative.
 * @param archetype The animal's producer name, for a refusal.
 * @param under Whether the poll bends down under the line from the root to
 * the target, as a foal reaches up to an udder; it bends up otherwise.
 * @returns The neck's and head's turns or the target's reachable interval.
 */
export function reachEquineHeadReach(
  bars: IEquineHeadReachBars,
  target: IAutoMovieVector3,
  gap: number,
  archetype: string,
  under: boolean = false,
): AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> {
  const local: IAutoMovieVector3 = toBodyEquineHeadReach(
    bars,
    AutoMovieEngineVector3.subtract(target, bars.root),
  );
  const a: number = AutoMovieEngineVector3.distance(bars.poll, bars.root);
  const b: number = bars.muzzle + gap;
  const horizontal: number = Math.hypot(local.x, local.z);
  const distance: number = Math.hypot(horizontal, local.y);
  const minimum: number = Math.abs(a - b);
  const maximum: number = a + b;
  const slack: number = 16 * Number.EPSILON * Math.max(1, maximum);
  if (distance < minimum - slack || distance > maximum + slack)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "target",
      value: distance,
      feasible: { kind: "range", minimum, maximum, unit: "m" },
      reason: `the target lies ${distance} m from the neck's root, outside the neck and head's reach`,
      fix: "Place the target within the neck and head's reach of the standing horse, or move the horse.",
    });
  const bearing: number = Math.atan2(local.x, local.z);
  const elevation: number =
    Math.atan2(local.y, horizontal) +
    (under ? -1 : 1) *
      Math.acos(
        Math.max(
          -1,
          Math.min(
            1,
            (a * a + distance * distance - b * b) / (2 * a * distance),
          ),
        ),
      );
  const forward: IAutoMovieVector3 = {
    x: Math.sin(bearing),
    y: 0,
    z: Math.cos(bearing),
  };
  const poll: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.scale(forward, a * Math.cos(elevation)),
    { x: 0, y: a * Math.sin(elevation), z: 0 },
  );
  const towards: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    local,
    poll,
  );
  return {
    success: true,
    value: {
      neck: turnEquineHeadReach(bars, bars.neck, bearing, elevation),
      head: turnEquineHeadReach(
        bars,
        bars.head,
        Math.atan2(towards.x, towards.z),
        Math.atan2(towards.y, Math.hypot(towards.x, towards.z)),
      ),
    },
  };
}
