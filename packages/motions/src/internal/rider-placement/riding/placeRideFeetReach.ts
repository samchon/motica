import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAnkleRidePedalFootTurn } from "../../bicycle-transfers/IAnkleRidePedalFootTurn";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { HUMAN_FOOT_BEARING } from "../../foot-support/HUMAN_FOOT_BEARING";
import { prepareHipJoints } from "../equestrian/prepareHipJoints";
import type { IPlaceRideFeetReach } from "./IPlaceRideFeetReach";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a pedal the leg cannot reach, never stretched.
 *
 * The turned ankle never lies beyond the bent reach (`ankleRidePedalFoot`)
 * unless the foot is pointed as far as it goes and still falls short, so
 * only a stretch above the bent reach can stretch the leg. The ride is read
 * on a 24 per second grid (the rate `admit` reads), one read of the support
 * for every pedal at each instant, and each local high above the bent reach
 * is located by Brent's method (`bracketedMinimum`) within its two
 * neighbouring cells. A stretch the grid misses would have to rise from the
 * bent reach to the straight leg and the bearing tolerance (about 26 mm for
 * an adult leg) within half a cell: a crank of 0.17 m turning at 200 rpm
 * rises at most 16 mm there.
 *
 * Where the farthest high leaves the ankle beyond the straight leg, the
 * posture the ride samples there decides: the posed ankle goal farther from
 * its hip joint than the thigh and shank by more than the bearing tolerance
 * (`HUMAN_FOOT_BEARING`, as `admit` holds a placed sole) is refused with
 * `reach` on `feet`, naming the shortfall. The test is the two-bone chain's
 * (ozz-animation `IKTwoBoneJob`, `SoftenTarget`: a target beyond the chain's
 * length is unreached).
 * Parameter props: The ride's pedals, its cheap turn reader and its posture.
 */
export function placeRideFeetReach(props: IPlaceRideFeetReach): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const { context, pedals } = props;
  const hipsAt = prepareHipJoints(context.body);
  const duration: number = context.params.duration;
  const count: number = Math.max(1, Math.ceil(duration * 24));
  const times: number[] = Array.from(
    { length: count + 1 },
    (_: unknown, i: number): number => (duration * i) / count,
  );
  const grid: (readonly IAnkleRidePedalFootTurn[])[] = times.map(
    (at: number): readonly IAnkleRidePedalFootTurn[] => props.turns(at),
  );
  for (const [p, pedal] of pedals.entries()) {
    function distance(i: number): number {
      return grid[i]![p]!.distance;
    }
    let worst: { at: number; distance: number } | undefined;
    for (let i: number = 0; i <= count; ++i) {
      if (
        distance(i) <= grid[i]![p]!.reach ||
        (i > 0 && distance(i - 1) > distance(i)) ||
        (i < count && distance(i + 1) > distance(i))
      )
        continue;
      const found: AutoMovieEngineMath.IBracketedMinimumResult =
        AutoMovieEngineMath.bracketedMinimum(
          (at: number): number => -props.turns(at)[p]!.distance,
          times[Math.max(0, i - 1)]!,
          times[Math.min(count, i + 1)]!,
          1e-4,
        );
      const peak: { at: number; distance: number } =
        -found.value > distance(i)
          ? { at: found.at, distance: -found.value }
          : { at: times[i]!, distance: distance(i) };
      if (worst === undefined || peak.distance > worst.distance) worst = peak;
    }
    if (worst === undefined) continue;
    const modelled: IAnkleRidePedalFootTurn = props.turns(worst.at)[p]!;
    if (modelled.shortfall <= HUMAN_FOOT_BEARING) continue;
    const posed: IAutoMovieMotionHumanPosture = props.posture(worst.at);
    const hip: IAutoMovieVector3 = hipsAt(
      posed.root,
      humanPostureHeading(posed),
      posed.joints.hips,
    )[pedal.side];
    const ankle: IAutoMovieVector3 =
      posed.limbs[pedal.side === "left" ? "leftLeg" : "rightLeg"]!.point;
    const far: number = AutoMovieEngineVector3.distance(ankle, hip);
    const shortfall: number = far - modelled.length;
    if (shortfall <= HUMAN_FOOT_BEARING) continue;
    return refuseHumanMotion({
      kind: "reach",
      axis: "feet",
      value: far,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: modelled.length + HUMAN_FOOT_BEARING,
        unit: "m",
      },
      reason: `the ${pedal.side} leg reaches ${modelled.length.toFixed(3)} m from the hip to the ankle, and on ${pedal.id} at ${worst.at.toFixed(2)} s the ankle lies ${far.toFixed(3)} m from it with the foot pointed down as far as it goes: ${(1000 * shortfall).toFixed(1)} mm short`,
      fix: "lower the seat or bring the pedal nearer, or seat a rider whose legs reach it",
    }, context.offset + worst.at, ankle);
  }
  return { success: true, value: null };
}
