import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionWeaponContact,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IResult as IPrepareHumanContextResult } from "../human-performance-aim/prepare-human-context/IResult";
import { release as stationarySeatAdmissionRelease } from "../locomotion/stationary-seat-admission/release";
import type { IHandover as IPreparePaceHumanMotionHandover } from "./prepare-pace-human-motion/IHandover";
import type { IResults as IPreparePaceHumanMotionResults } from "./prepare-pace-human-motion/IResults";
import { handover as preparePaceHumanMotionHandover } from "./prepare-pace-human-motion/handover";
import { prepareLocate } from "./prepareLocate";
import { previewHumanMotion } from "./previewHumanMotion";
import { readAuthoredHumanMotion } from "./readAuthoredHumanMotion";

/**
 * A placed action's motion prepared again in its own context on the placed
 * film, its timing as it was placed.
 */
export function prepareAgain(
  settle: IPrepareHumanContextResult["settle"],
  { template }: IAutoMovieMotionHumanPlaying,
  context: IAutoMovieMotionHumanActionContext,
  original: IAutoMovieMotionHumanPrepared,
  located: ReturnType<ReturnType<typeof prepareLocate>>,
  { arms, seats }: IPreparePaceHumanMotionResults,
  attempted: boolean,
  locateFinding: (finding: IAutoMovieMotionError) => IAutoMovieMotionError,
  startTime: number,
  endTime: number,
): NonNullable<IAutoMovieMotionHumanSegment["prepare"]> {
  const { end, events, decisive, launches } = original;
  return (
    stops: readonly IAutoMovieMotionWeaponContact[],
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> => {
    const handover: IPreparePaceHumanMotionHandover =
      preparePaceHumanMotionHandover({ arms, seats });
    const { notice: _notice, ...settled } = settle(context);
    const prepared = readAuthoredHumanMotion({
      ...settled,
      handover,
      ...(stops.length === 0 ? {} : { stops }),
    }, template);
    const value = prepared.value ?? original;
    const preview: boolean = attempted || !prepared.success;
    const motion: IAutoMovieMotionHumanPrepared = located(preview
      ? { ...previewHumanMotion(value, attempted ? events : []), end }
      : {
          ...value,
          end,
          events,
          // The settled sweep and capture receipts refer to the placed launches.
          launches,
          ...(decisive === undefined ? {} : { decisive }),
        });

    seats = undefined;
    stationarySeatAdmissionRelease(handover);
    const warnings: IAutoMovieMotionError[] = [];
    for (const warning of prepared.warnings ?? []) {
      const locatedWarning: IAutoMovieMotionError = locateFinding(warning);
      const time: number | undefined = locatedWarning.location?.filmTime;
      if (time === undefined || (time >= startTime && time <= endTime))
        warnings.push(locatedWarning);
    }
    const metadata: Pick<typeof prepared, "warnings"> = warnings.length === 0 ? {} : { warnings };
    return prepared.success
      ? { success: true, value: motion, ...metadata }
      : { success: false, value: motion, errors: prepared.errors.map(locateFinding), ...metadata };
  };
}
