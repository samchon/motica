import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineFoal } from "../../animals/AutoMovieArchetypeEquineFoal";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { EQUINE_FOAL_FOLLOW_STEP } from "./EQUINE_FOAL_FOLLOW_STEP";

/** A foal's ride following a mare. */
export function followEquineFoalArchetype<Id extends string, D extends string>(
  foal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  mare: AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  keep: AutoMovieArchetypeEquineFoal.IFollow,
): AutoMovieArchetype.IAdmission<
  AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>
> {
  const sign: number = keep.side === "left" ? 1 : -1;
  const samples: AutoMovieArchetypeTrajectory.ISample[] = [];
  for (
    let k: number = 0;
    k * EQUINE_FOAL_FOLLOW_STEP <= mare.duration + 1e-9;
    k++
  ) {
    const time: number = Math.min(mare.duration, k * EQUINE_FOAL_FOLLOW_STEP);
    const at: IAutoMovieTransform = mare.at(time).placement;
    const point: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(at, {
      x: sign * keep.out,
      y: 0,
      z: -keep.back,
    });
    samples.push({ time, x: point.x, z: point.z });
  }
  const timed = AutoMovieArchetypeTrajectory.timed(foal.archetype, samples);
  if (!timed.success) return timed;
  const followed = AutoMovieArchetypeQuadruped.ride(foal, timed.value);
  const warnings: IAutoMovieArchetypeError[] = [...(timed.warnings ?? []), ...(followed.warnings ?? [])];
  return warnings.length === 0 ? followed : { ...followed, warnings };
}
