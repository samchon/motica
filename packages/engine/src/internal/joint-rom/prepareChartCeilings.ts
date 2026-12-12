import type {
  IAutoMovieAngleRange,
  IAutoMovieAxisFrame,
  IAutoMovieJointConstraint,
  IAutoMovieRestFrame,
} from "@automovie/interface";

import { prepareSwivelReadingRange } from "../kinematics/swivel-readings/prepareSwivelReadingRange";
import { swivelReadingInterval } from "../kinematics/swivel-readings/swivelReadingInterval";
import { swivelReadingRig } from "../kinematics/swivel-readings/swivelReadingRig";
import type { IReading } from "./IReading";
import { ROM_TOLERANCE } from "./ROM_TOLERANCE";
import { prepareFlexedCeiling } from "./prepareFlexedCeiling";

/*
 * Prepare one chart's reading of the ceilings that rise with flexion
 * (`prepareFlexedCeiling`) over an interval of swivels, as the clamp reads
 * them (`prepareClampJointRomValues`): 1 where the interval certainly reads a
 * coupled axis past its ceiling at the flexion it reads, -1 where it certainly
 * reads every one within, 0 where the angle ranges cannot tell (interval
 * analysis, Moore 1966). The axis's sinusoid bounds read its widest interval
 * (`swivelReadingInterval`), which bounds the ceiling at every flexion; this
 * reads the ceiling itself, which a coupled ceiling's two angles make no
 * sinusoid of the swivel. Each ceiling is nondecreasing in flexion, so the
 * least flexion bounds it below and the greatest above. Null for a box with no
 * coupling.
 */
export function prepareChartCeilings(
  constraint: IAutoMovieJointConstraint,
  frame: IAutoMovieRestFrame | undefined,
  alternate: boolean,
): ((reading: IReading) => (low: number, high: number) => -1 | 0 | 1) | null {
  const coupled: readonly ICoupled[] = (["abduction", "twist"] as const).flatMap(
    (axis: "abduction" | "twist"): ICoupled[] => {
      const ceiling: ((flexion: number | null) => number) | null =
        prepareFlexedCeiling(constraint, axis);
      const widest: IAutoMovieAngleRange | null = swivelReadingInterval(
        constraint,
        axis,
      );
      return ceiling === null || widest === null
        ? []
        : [
            {
              axis,
              ceiling,
              frame: frame?.[axis],
              centre: centreOf(swivelReadingRig(widest, frame?.[axis])),
            },
          ];
    },
  );
  if (coupled.length === 0) return null;
  // An immobile flexion reads the ceiling at 0, a ranged one clamped into its
  // interval, as the clamp reads it.
  const flexion: IAutoMovieAngleRange | null = constraint.flexion;
  const flexionFrame: IAutoMovieAxisFrame | undefined = frame?.flexion;
  const flexionCentre: number =
    flexion === null ? 0 : centreOf(swivelReadingRig(flexion, flexionFrame));
  return (
    reading: IReading,
  ): ((low: number, high: number) => -1 | 0 | 1) => {
    const flexed: ReturnType<typeof prepareSwivelReadingRange> =
      prepareSwivelReadingRange(reading.flexion, alternate, flexionCentre);
    const axes: readonly {
      ceiling: (flexion: number | null) => number;
      frame: IAutoMovieAxisFrame | undefined;
      range: ReturnType<typeof prepareSwivelReadingRange>;
    }[] = coupled.map((c: ICoupled) => ({
      ceiling: c.ceiling,
      frame: c.frame,
      range: prepareSwivelReadingRange(reading[c.axis], alternate, c.centre),
    }));
    return (low: number, high: number): -1 | 0 | 1 => {
      let least: number = 0;
      let most: number = 0;
      if (flexion !== null) {
        const rig: readonly [number, number] | null = flexed(low, high);
        if (rig === null) return 0;
        const [from, to] = clinicalOf(rig, flexionFrame);
        least = Math.min(flexion.max, Math.max(flexion.min, from));
        most = Math.min(flexion.max, Math.max(flexion.min, to));
      }
      let within: boolean = true;
      for (const axis of axes) {
        const rig: readonly [number, number] | null = axis.range(low, high);
        if (rig === null) {
          within = false;
          continue;
        }
        const [from, to] = clinicalOf(rig, axis.frame);
        if (from > axis.ceiling(most) + ROM_TOLERANCE) return 1;
        if (to > axis.ceiling(least) + ROM_TOLERANCE) within = false;
      }
      return within ? -1 : 0;
    };
  };
}

/** A coupled axis: its ceiling, its rest mapping and its rig interval's centre. */
interface ICoupled {
  axis: "abduction" | "twist";
  ceiling: (flexion: number | null) => number;
  frame: IAutoMovieAxisFrame | undefined;
  centre: number;
}

function centreOf([lo, hi]: [number, number]): number {
  return (lo + hi) / 2;
}

/** A rig range read back as clinical degrees (`swivelReadingRig` inverted). */
function clinicalOf(
  [from, to]: readonly [number, number],
  frame: IAutoMovieAxisFrame | undefined,
): [number, number] {
  const sign: number = frame?.sign ?? 1;
  const neutral: number = frame?.neutral ?? 0;
  const a: number = neutral + sign * from;
  const b: number = neutral + sign * to;
  return a <= b ? [a, b] : [b, a];
}
