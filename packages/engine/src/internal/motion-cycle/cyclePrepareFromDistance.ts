import type {
  IAutoMovieMotionCycle,
  IAutoMovieResult,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import type { IPhase as IMotionCycleDistancePhase } from "../motion-profile/motion-cycle-distance/IPhase";
import type { IPrepared as IMotionCycleDistancePrepared } from "../motion-profile/motion-cycle-distance/IPrepared";
import { prepare as motionCycleDistancePrepare } from "../motion-profile/motion-cycle-distance/prepare";
import { prepareTurns as motionCycleDistancePrepareTurns } from "../motion-profile/motion-cycle-distance/prepareTurns";
import { prepareCycle } from "./prepareCycle";

/**
 * Prepare one turn per stride on the speed profile's clock.
 */
export function cyclePrepareFromDistance(
  props: IAutoMovieMotionCycle.IDistance,
): IAutoMovieResult<IAutoMovieMotionCycle.IPlannedDistance, IAutoMovieEngineKernelError<"stride-table" | "stride-speed" | "stride-length">, null> {
  const { profile, strides }: IAutoMovieMotionCycle.IDistance = props;
  const result = motionCycleDistancePrepare(
    profile,
    strides,
  );
  if (!result.success) return result;
  const prepared: IMotionCycleDistancePrepared = result.value;
  const offset: number = props.offset ?? 0;
  const { phases, length }: IMotionCycleDistancePrepared = prepared;
  const { start, end, at }: IAutoMovieSpeedProfile.IProfile = profile;
  const last: number = offset + prepared.total;
  const limits: readonly number[] = phases.map(
    (phase: IMotionCycleDistancePhase): number => offset + phase.after,
  );
  const phaseOf: (turns: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      phases.length,
      (phase: number): number => limits[phase]!,
    );
  const turned: (t: number) => number =
    motionCycleDistancePrepareTurns(prepared);
  function periodAt(t: number): number {
    const speed: number = at(t).speed;
    return speed === 0 ? Infinity : length(speed) / speed;
  }
  const cycle: IAutoMovieMotionCycle.IPlanned = prepareCycle(
    props.name,
    offset,
    props.footfalls ?? [],
    {
      turns: (t: number): number => offset + turned(t),
      period: (t: number): number =>
        t < start || t >= end ? Infinity : periodAt(t),
      when: (turns: number): number => {
        if (turns <= offset) return start;
        if (turns > last) return Infinity;
        const index: number = phaseOf(turns);
        const phase: IMotionCycleDistancePhase = phases[index]!;
        if (turns === limits[index]) return phase.end;
        return AutoMovieEngineMath.bracketedBisection(
          (t: number): boolean =>
            offset + (phase.before + phase.turns(t - phase.start)) < turns,
          phase.start,
          phase.end,
          Number.MIN_VALUE,
        );
      },
    },
  );
  const value: IAutoMovieMotionCycle.IPlannedDistance = {
    ...cycle,
    periodAtEnd(): number {
      return end > start ? periodAt(end) : Infinity;
    },
  };
  return { ...result, value };
}
