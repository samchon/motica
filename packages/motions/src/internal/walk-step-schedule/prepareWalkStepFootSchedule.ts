import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkFoot,
} from "@automovie/interface";

import { humanFootHeading } from "../foot-support/humanFootHeading";
import { WALK_STEP_FOOT_PUSH } from "../locomotion/WALK_STEP_FOOT_PUSH";
import { prepareWalkFootStance } from "../walk-foot-contacts/prepareWalkFootStance";
import type { IWalkStepFootAirborne } from "./IWalkStepFootAirborne";
import type { IWalkStepFootScheduled } from "./IWalkStepFootScheduled";
import type { IWalkStepFootStep } from "./IWalkStepFootStep";
import type { IScheduled } from "./prepare-walk-step-foot-schedule/IScheduled";
import { prepareInheritedStance } from "./prepare-walk-step-foot-schedule/prepareInheritedStance";

/**
 * Prepares one foot's stance and swing from timed world-space footprints.
 *
 * @param side The foot.
 * @param start The foot flat where the walk begins.
 * @param own The foot's footfalls, in order.
 * @param typical The gait's cruising stance, seconds, which an opening or
 * closing stance's rockers take their shares of
 * (`walkFootStance`).
 * @param raised How far the gait holds the heels off the floor, degrees.
 * @param inPlace A stepping turn without a heel strike or forefoot push.
 * @param airborne A foot entered in the air, its first footfall's toe-off at
 * the start: its first swing leaves from where it is, with the velocity it
 * entered with, instead of from an opening stance. Absent for a foot
 * standing at the start.
 * @param landing The stance a raised gait's closing stance takes its
 * rockers' shares of (`walkFootStance`); `typical` when absent.
 * @param forefoot Whether this gait keeps the fixed forefoot through turns and arrival.
 * @param entered Opening heel raise on the displayed entry, degrees.
 * @returns The foot's scheduled stance at a second, with its swing while it
 * swings.
 */
export function prepareWalkStepFootSchedule(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  start: IAutoMovieMotionHumanFoot.IPlacement,
  own: readonly IWalkStepFootStep[],
  typical: number,
  raised: number,
  inPlace: boolean = false,
  airborne?: IWalkStepFootAirborne,
  landing: number = typical,
  forefoot: boolean = false,
  entered: number = 0,
): (t: number) => IWalkStepFootScheduled {
  const stance: ReturnType<typeof prepareWalkFootStance> =
    prepareWalkFootStance(body, side);
  const footfalls: readonly (IWalkStepFootStep | undefined)[] = [
    ...own,
    undefined,
  ];
  const stances: readonly IScheduled["stance"][] = footfalls.map(
    (next: IWalkStepFootStep | undefined, i: number): IScheduled["stance"] => {
      const previous: IWalkStepFootStep | undefined = own[i - 1];
      const flat: IAutoMovieMotionHumanFoot.IPlacement =
        previous?.flat ?? start;
      const facing: number =
        previous?.heading ?? humanFootHeading(start.rotation);
      const strike: number = previous?.heelStrike ?? -Infinity;

      // The opening stance follows its first step's direction; later ones
      // retain the direction of the footprint they stand on.
      const backward: boolean = (previous ?? next)?.backward === true;
      const staged =
        !forefoot && (inPlace || previous?.inPlace === true)
          ? (): IAutoMovieMotionHumanWalkFoot.IFoot => ({
              placement: {
                ankle: { ...flat.ankle },
                rotation: { ...flat.rotation },
              },
              toes: 0,
            })
          : stance(
              flat,
              facing,
              strike,
              next?.toeOff ?? Infinity,
              next?.push ?? -WALK_STEP_FOOT_PUSH,
              typical,
              raised,
              backward,
              landing,
              forefoot,
              entered,
            );
      return previous?.inherited === undefined
        ? staged
        : prepareInheritedStance(
            body,
            side,
            previous.inherited,
            strike,
            next?.toeOff ?? Infinity,
            typical,
            staged,
          );
    },
  );
  const scheduled: readonly IScheduled[] = footfalls.map(
    (step: IWalkStepFootStep | undefined, i: number): IScheduled => ({
      step,
      stance: stances[i]!,
      swing:
        step === undefined
          ? undefined
          : {
              from:
                i === 0 && airborne !== undefined
                  ? {
                      placement: {
                        ankle: { ...airborne.foot.placement.ankle },
                        rotation: { ...airborne.foot.placement.rotation },
                      },
                      toes: airborne.foot.toes,
                    }
                  : stances[i]!(step.toeOff),
              to: stances[i + 1]!(step.heelStrike),
            },
    }),
  );
  const next: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      own.length,
      (index: number): number => own[index]!.heelStrike,
    );
  return (t: number): IWalkStepFootScheduled => {
    const place: number = next(t);
    const { step, stance: stood, swing }: IScheduled = scheduled[place]!;
    if (step === undefined || swing === undefined) return stood(t);
    // Before the start a foot entered in the air was moving as it entered,
    // so its swing leaves with the entry's velocity.
    if (place === 0 && airborne !== undefined && t < step.toeOff)
      return {
        placement: {
          ankle: AutoMovieEngineVector3.add(
            airborne.foot.placement.ankle,
            AutoMovieEngineVector3.scale(airborne.velocity, t - step.toeOff),
          ),
          rotation: { ...airborne.foot.placement.rotation },
        },
        toes: airborne.foot.toes,
      };
    if (t < step.toeOff) return stood(t);
    const u: number = (t - step.toeOff) / (step.heelStrike - step.toeOff);
    const end: IAutoMovieMotionHumanWalkFoot.IFoot =
      u < 0.5 ? swing.from : swing.to;
    return {
      placement: {
        ankle: { ...end.placement.ankle },
        rotation: { ...end.placement.rotation },
      },
      toes: end.toes,
      ...(end.forefoot === undefined ? {} : { forefoot: end.forefoot }),
      swing: { place, u, off: step.toeOff, on: step.heelStrike },
    };
  };
}
