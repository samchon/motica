import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeEquineFoal } from "../../animals/AutoMovieArchetypeEquineFoal";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { planQuadrupedRestArchetype } from "../quadruped-anatomy/planQuadrupedRestArchetype";
import { restedEquineLibertyArchetype } from "../quadruped-placement/restedEquineLibertyArchetype";
import { afterEquineRecumbency } from "./afterEquineRecumbency";
import { nursedEquineFoalArchetype } from "./nursedEquineFoalArchetype";

/**
 * The foaling: the mare lies down on her side, the foal is delivered lying
 * behind her and rises.
 */
export function foalingEquineFoalArchetype<Id extends string, D extends string>(
  mare: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  ride: AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  foal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  timing: AutoMovieArchetypeEquineFoal.IFoaling,
): IAutoMovieResult<
  AutoMovieArchetypeEquineFoal.IFoalingRides<Id, D>,
  IAutoMovieArchetypeError,
  AutoMovieArchetypeEquineFoal.IFoalingFallback<Id, D>
> {
  /**
   * The source dimensions with the quadruped size the ride solves.
   */
  type Dimension = D | AutoMovieArchetypeQuadrupedBody.Dimension;
  const reclined = afterEquineRecumbency(mare, ride, { from: timing.from, ...timing.mare });
  if (!reclined.success) return { ...reclined, value: { mare: reclined.value, foal: null } };
  const lying: AutoMovieArchetypeRide.IRide<Id, Dimension> = reclined.value;
  const halt: AutoMovieArchetypeRide.ISample<Id, Dimension> = ride.at(
    ride.duration,
  );
  const place: IAutoMovieTransform = {
    ...halt.placement,
    translation: AutoMovieArchetypeFrame.point(halt.placement, {
      x: 0,
      y: 0,
      z: -timing.behind,
    }),
  };
  const rest = restedEquineLibertyArchetype(foal, place, timing.foal);
  if (!rest.success) return { ...rest, value: { mare: lying, foal: null }, warnings: reclined.warnings };
  const prepared = planQuadrupedRestArchetype(foal, rest.value);
  const warnings: IAutoMovieArchetypeError[] = [...(reclined.warnings ?? []), ...(prepared.warnings ?? [])];
  if (!prepared.success) return { ...prepared, value: { mare: lying, foal: null }, warnings };
  const clip: AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, Dimension> = prepared.value;
  const down: number = clip.events.bellyOn;
  function at(
    t: number,
  ): AutoMovieArchetypeRide.ISample<Id, Dimension> {
    const shown: AutoMovieArchetypeQuadrupedRestPlan.ISample<Id, Dimension> =
      clip.sample(
        Math.min(clip.duration, down + Math.max(0, t - timing.delivery)),
      );
    return {
      archetype: shown.animal,
      // A sternal rest poses its parts in place.
      placement: AutoMovieArchetypeFrame.copy(place),
      trajectory: ride.plan.at(Math.min(t, ride.duration)),
    };
  }
  const born: AutoMovieArchetypeRide.IRide<Id, Dimension> = {
    plan: ride.plan,
    duration: timing.delivery + clip.duration - down,
    instants: [
      { time: timing.delivery, label: "foal:delivered" },
      ...Object.entries(clip.events)
        .filter(([, time]: [string, number]): boolean => time > down)
        .map(
          ([label, time]: [string, number]): AutoMovieArchetypeRide.IRideInstant => ({
            label: `rest:${label}`,
            time: timing.delivery + time - down,
          }),
        ),
    ],
    at,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, Dimension> =
        at(t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  if (timing.suckle === undefined) return { success: true, value: { mare: lying, foal: born }, warnings };
  const nursed = nursedEquineFoalArchetype(foal, born, lying, timing.suckle);
  warnings.push(...(nursed.warnings ?? []));
  return nursed.success
    ? { success: true, value: { mare: lying, foal: nursed.value }, warnings }
    : { success: false, value: { mare: lying, foal: nursed.value }, errors: nursed.errors, warnings };
}
