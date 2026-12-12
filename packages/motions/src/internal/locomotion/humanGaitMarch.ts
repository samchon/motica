import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanWalkGait,
} from "@automovie/interface";

import { walkCadenceBeats } from "../walk-cadence/walkCadenceBeats";
import { walkCadencePeriod } from "../walk-cadence/walkCadencePeriod";
import { planHumanGait } from "../gait-admission/planHumanGait";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanStyledGait } from "./IHumanStyledGait";
import { HUMAN_GAIT_MARCH } from "./HUMAN_GAIT_MARCH";
import { HumanGaitCounted } from "./HumanGaitCounted";
import { HumanGaitDistance } from "./HumanGaitDistance";
import { HumanGaitRegulated } from "./HumanGaitRegulated";
import type { IDOUBLEItem } from "./IDOUBLEItem";
import { prepareHumanGaitStyled } from "./prepareHumanGaitStyled";
import { walkStationResolve } from "./walkStationResolve";
import { finishWalkStation } from "./finishWalkStation";
import { walkWalking } from "./walkWalking";
import type { IPreparedWalkStation } from "./IPreparedWalkStation";
import type { IResolvedWalkStation } from "./IResolvedWalkStation";

/**
 * A march: the drill step at the drill cadence, the arms swung straight.
 */
export const humanGaitMarch: IHumanStyledGait<IAutoMovieMotionHumanGait.IMarch> =
  prepareHumanGaitStyled(
    "march",
    (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGait.IMarch>,
    ): ReturnType<typeof planHumanGait> => {
      const l: number = context.body.measure.hipHeight;

      // The cadence and the drill step: the regulation's time, or the beat track's period when the march keeps step to one.
      const regulated: ReturnType<typeof HumanGaitRegulated> = HumanGaitRegulated(context, context.params);
      if (!regulated.success) return regulated;
      const drill: IDOUBLEItem = regulated.value;
      const timed: ReturnType<typeof walkCadenceBeats> | undefined =
        context.params.cadence === undefined
          ? undefined
          : walkCadenceBeats(context, context.params.cadence);
      if (timed?.success === false) return withContactWarnings(timed, regulated);
      const beats: number[] = timed?.value ?? [];
      const period: number | undefined = beats.length < 2 ? undefined : walkCadencePeriod(beats);
      const cadence: number = period === undefined ? drill.cadence : 60 / period;

      // The whole number of steps nearest the way in drill steps, taken at the cadence: the step and the speed follow from them. A march keeping station takes as many steps as the cadence fits in the station's span, and the step gives.
      const placed: ReturnType<typeof walkStationResolve<IAutoMovieMotionHumanGait.IMarch>> =
        walkStationResolve(context);
      if (!placed.success && placed.value === null) return withContactWarnings({ ...placed, value: null }, regulated, timed);
      const resolved: IResolvedWalkStation<IAutoMovieMotionHumanGait.IMarch> = placed.value!;
      const way: number = HumanGaitDistance(resolved.context);
      const station: IPreparedWalkStation | undefined = resolved.station;
      const count: number =
        station === undefined
          ? Math.max(2, Math.round(way / drill.step))
          : Math.max(
              2,
              Math.round(
                ((station.end - context.offset) *
                  cadence) /
                  60,
              ),
            );
      const step: number = HumanGaitCounted(way, count);
      const speed: number = (step * cadence) / 60;
      const gait: IAutoMovieMotionHumanWalkGait = {
        ...walkWalking(
          (speed * speed) / (AutoMovieEngineGravity.STANDARD * l),
        ),
        step: (): number => step / l,
        arms: HUMAN_GAIT_MARCH.arms,
        unevenness: HUMAN_GAIT_MARCH.unevenness,
        called: true,
      };
      return withContactWarnings(
        finishWalkStation(
          placed,
          station === undefined ? undefined : station.end - context.offset,
          planHumanGait(resolved.context, { gait }, undefined, { station, beats, period }),
        ),
        regulated, timed,
      );
    },
  );
