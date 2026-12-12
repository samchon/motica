import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedLateralRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedLateralRestPlan";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { planQuadrupedLateralRestArchetype } from "../articulated-placement/planQuadrupedLateralRestArchetype";
import { restedEquineLibertyArchetype } from "../quadruped-placement/restedEquineLibertyArchetype";
import { EQUINE_FALL_SPEED } from "./EQUINE_FALL_SPEED";
import { prepareEquineBlend } from "./prepareEquineBlend";
import { yawEquineFallArchetype } from "./yawEquineFallArchetype";

/** Stage a fall over a horse's ride. */
export function afterEquineFallArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  ride: AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  cue: AutoMovieArchetypeEquineLibertyCue.IFall,
): IAutoMovieResult<
  AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  IAutoMovieArchetypeError
> {
  /**
   * The source dimensions with the quadruped size the ride solves.
   */
  type Dimension = D | AutoMovieArchetypeQuadrupedBody.Dimension;
  const errors: IAutoMovieArchetypeError[] = [];
  function refuse(axis: string, value: unknown, reason: string): void {
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: animal.archetype,
      axis,
      path: `$input.${axis}`,
      value,
      feasible: null,
      reason,
      fix: "Stage a fall from a canter or gallop no faster than the bound, onto ground marked prepared, with a positive drop within the slide's time.",
    }));
  }
  if (cue.prepared !== true)
    refuse(
      "surface",
      cue.prepared,
      "a fall goes only onto ground marked prepared",
    );
  const startsWithinRide: boolean = cue.from >= 0 && cue.from < ride.duration;
  if (!startsWithinRide)
    refuse("from", cue.from, "a fall starts within the ride");
  if (cue.slide <= 0)
    refuse("slide", cue.slide, "a fall slides a positive distance");
  if (cue.drop <= 0)
    refuse("drop", cue.drop, "a fall has a positive drop duration");
  if (!startsWithinRide) return { success: false, value: ride, errors };
  const speed: number = ride.plan.at(cue.from).speed;
  if (speed <= 0 || speed > EQUINE_FALL_SPEED)
    refuse(
      "speed",
      speed,
      `a fall starts from a moving horse no faster than ${EQUINE_FALL_SPEED} m/s`,
    );
  const stop: number = (2 * cue.slide) / speed;
  if (speed > 0 && cue.slide > 0 && cue.drop > stop)
    refuse(
      "drop",
      cue.drop,
      `a fall's drop is positive and within its slide's ${stop} s`,
    );
  if (errors.length !== 0) return { success: false, value: ride, errors };

  const start: AutoMovieArchetypeRide.ISample<Id, Dimension> = ride.at(
    cue.from,
  );
  const heading: IAutoMovieQuaternion = yawEquineFallArchetype(
    start.placement.rotation,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    heading,
    {
      x: 0,
      y: 0,
      z: 1,
    },
  );
  const ground: IAutoMovieTransform = {
    ...start.placement,
    rotation: heading,
    translation: { ...start.placement.translation, y: 0 },
  };
  const rest = restedEquineLibertyArchetype(animal, ground, cue.rest);
  if (!rest.success) return { ...rest, value: ride };
  const prepared = planQuadrupedLateralRestArchetype(animal, rest.value, cue.lateral);
  if (!prepared.success) return { ...prepared, value: ride };
  const clip: AutoMovieArchetypeQuadrupedLateralRestPlan.IClip<Id, Dimension> = prepared.value;
  const down: number = clip.events.lateralOn;
  const lying: AutoMovieArchetypeQuadrupedLateralRestPlan.ISample<
    Id,
    Dimension
  > = clip.sample(down);
  function travel(t: number): number {
    const tau: number = Math.min(stop, t - cue.from);
    return speed * tau - (speed * speed * tau * tau) / (4 * cue.slide);
  }
  function slid(
    frame: IAutoMovieTransform,
    t: number,
  ): IAutoMovieTransform {
    return {
      ...frame,
      translation: AutoMovieEngineVector3.addScaled(
        frame.translation,
        forward,
        travel(t),
      ),
    };
  }

  // Once standing it may walk off from where it rose, along its heading.
  const risen: number = cue.from + stop + clip.duration - down;
  const stand: IAutoMovieVector3 = AutoMovieArchetypeFrame.compose(
    slid(ground, risen),
    clip.sample(clip.duration).placement,
  ).translation;
  const walk =
    cue.away === undefined
      ? undefined
      : AutoMovieArchetypeQuadruped.ride(
          animal,
          {
            start: {
              x: stand.x,
              z: stand.z,
              heading: (Math.atan2(forward.x, forward.z) * 180) / Math.PI,
            },
            cruise: cue.away.speed,
            startSpeed: 0,
            endSpeed: 0,
            acceleration: 1,
            deceleration: 1,
            startFromStanding: true,
            legs: [{ kind: "straight", length: cue.away.length }],
          },
          "walk",
        );
  const away: AutoMovieArchetypeRide.IRide<Id, Dimension> | undefined = walk?.value ?? undefined;
  const warnings: IAutoMovieArchetypeError[] = [...(prepared.warnings ?? []), ...(walk?.warnings ?? []).map(placeWalkFinding)];
  if (walk?.success === false) errors.push(...walk.errors.map(placeWalkFinding));

  const jerk: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const blend: ReturnType<typeof prepareEquineBlend<Id, Dimension>> =
    prepareEquineBlend(start.archetype, lying.animal);

  function at(
    t: number,
  ): AutoMovieArchetypeRide.ISample<Id, Dimension> {
    if (t < cue.from) return ride.at(t);
    if (away !== undefined && t >= risen) return away.at(t - risen);
    const trajectory: AutoMovieArchetypeRide.ISample<Id, Dimension>["trajectory"] =
      ride.plan.at(Math.min(t, ride.duration));
    if (t >= cue.from + stop) {
      const shown: AutoMovieArchetypeQuadrupedLateralRestPlan.ISample<
        Id,
        Dimension
      > = clip.sample(Math.min(clip.duration, down + t - cue.from - stop));
      return {
        archetype: shown.animal,
        placement: AutoMovieArchetypeFrame.compose(
          slid(ground, t),
          shown.placement,
        ),
        trajectory,
      };
    }
    const flat: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
      slid(ground, t),
      lying.placement,
    );
    const share: number = jerk.share(Math.min(1, (t - cue.from) / cue.drop));
    if (share >= 1)
      return { archetype: lying.animal, placement: flat, trajectory };
    return {
      archetype: blend(slid(start.placement, t), flat, share),
      placement: flat,
      trajectory,
    };
  }
  const instants: AutoMovieArchetypeRide.IRideInstant[] = [
    ...ride.instants.filter(
      (instant: AutoMovieArchetypeRide.IRideInstant): boolean => instant.time < cue.from,
    ),
    { time: cue.from, label: "fall:start" },
    { time: cue.from + cue.drop, label: "fall:down" },
    { time: cue.from + stop, label: "fall:stop" },
    ...Object.entries(clip.events)
      .filter(([, seconds]: [string, number]): boolean => seconds > down)
      .map(
        ([label, seconds]: [string, number]): AutoMovieArchetypeRide.IRideInstant => ({
          label: `rest:${label}`,
          time: cue.from + stop + seconds - down,
        }),
      ),
  ].sort((p: AutoMovieArchetypeRide.IRideInstant, q: AutoMovieArchetypeRide.IRideInstant): number => p.time - q.time);
  const value: AutoMovieArchetypeRide.IRide<Id, Dimension> = {
    plan: ride.plan,
    duration: risen + (away?.duration ?? 0),
    instants: [
      ...instants,
      ...(away?.instants ?? []).map(
        (instant: AutoMovieArchetypeRide.IRideInstant): AutoMovieArchetypeRide.IRideInstant => ({
          ...instant,
          time: instant.time + risen,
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
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };

  function placeWalkFinding(finding: IAutoMovieArchetypeError): IAutoMovieArchetypeError {
    return {
      ...finding,
      location: { ...finding.location, filmTime: risen + (finding.location?.filmTime ?? 0) },
    };
  }
}
