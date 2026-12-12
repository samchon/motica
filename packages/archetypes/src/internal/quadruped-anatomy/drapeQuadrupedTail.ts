import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { QUADRUPED_CAUDAL_LIMIT } from "./QUADRUPED_CAUDAL_LIMIT";
import { QUADRUPED_TAIL_REST } from "./QUADRUPED_TAIL_REST";

// Convert at the inner side of the bound to keep quaternion composition and
// decomposition inside the declared joint range in binary64.
const LIMIT: number = (QUADRUPED_CAUDAL_LIMIT * Math.PI) / 180 * (1 - 32 * Number.EPSILON);

/**
 * Drape a tail over the ground beneath it: from the dock out, each caudal bar
 * whose far end would enter the ground turns about the body's lateral axis
 * through its own joint by the least angle that rests that end on it, within
 * `QUADRUPED_CAUDAL_LIMIT`, and carries the bars beyond it along.
 * @param points The chain's joints, the dock and then each bar's far end, in
 *   one frame with the other arguments; the turns move them in place.
 * @param radii Each bar's radius, metres, from the dock out.
 * @param axis The body's lateral axis, a unit vector.
 * @param rearward The body's rearward direction, a unit vector.
 * @param ground The ground's surface under a point.
 * @returns Each bar's turn about `axis` through its joint, radians, from the
 *   dock out; zero for a bar the ground does not reach.
 */
export function drapeQuadrupedTail(
  points: IAutoMovieVector3[],
  radii: readonly number[],
  axis: IAutoMovieVector3,
  rearward: IAutoMovieVector3,
  ground: (point: IAutoMovieVector3) => AutoMovieArchetypeQuadrupedFooting.ISurface | undefined,
): number[] {
  const about: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  return radii.map((barRadius: number, k: number): number => {
    const dock: IAutoMovieVector3 = points[k]!;
    const tip: IAutoMovieVector3 = points[k + 1]!;
    const surface: AutoMovieArchetypeQuadrupedFooting.ISurface | undefined = ground(tip);
    if (surface === undefined) return 0;
    const { normal, point: origin }: AutoMovieArchetypeQuadrupedFooting.ISurface = surface;
    const radius: number = barRadius + QUADRUPED_TAIL_REST;
    function gap(point: IAutoMovieVector3): number {
      return AutoMovieEngineVector3.dot(
        normal,
        AutoMovieEngineVector3.subtract(point, origin),
      );
    }
    if (gap(tip) >= radius) return 0;
    // The far end turns about the body's lateral axis through the bar's joint: its gap is A cos a + B sin a + gap(joint).
    const along: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(tip, dock);
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.cross(axis, along);
    const a: number = AutoMovieEngineVector3.dot(normal, along);
    const b: number = AutoMovieEngineVector3.dot(normal, across);
    const c: number = radius - gap(dock);
    const reach: number = Math.hypot(a, b);
    const phase: number = Math.atan2(b, a);
    // The tail trails: a bar turns the way that carries its end toward the body's rear, never forward under the body.
    const rear: number =
      AutoMovieEngineVector3.dot(across, rearward) >= 0 ? 1 : -1;
    const turn: number =
      c >= reach
        ? rear * LIMIT
        : Math.min(
            ...[phase - Math.acos(c / reach), phase + Math.acos(c / reach)].map(
              (angle: number): number => {
                const wrapped: number = rear * angle;
                return (
                  wrapped - 2 * Math.PI * Math.floor(wrapped / (2 * Math.PI))
                );
              },
            ),
          ) * rear;
    const bounded: number = Math.max(-LIMIT, Math.min(LIMIT, turn));
    // The bars beyond turn with this one about its joint.
    const rotation: IAutoMovieQuaternion = about((bounded * 180) / Math.PI);
    for (let j: number = k + 1; j < points.length; ++j)
      points[j] = AutoMovieEngineVector3.add(
        dock,
        AutoMovieEngineQuaternion.rotateVector(
          rotation,
          AutoMovieEngineVector3.subtract(points[j]!, dock),
        ),
      );
    return bounded;
  });
}
