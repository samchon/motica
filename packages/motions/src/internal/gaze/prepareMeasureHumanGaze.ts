import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanGazePreparation as IGaze } from "./IHumanGazePreparation";
import { prepareHumanGazeRequest as gaze } from "./prepareHumanGazeRequest";
import { prepareHumanGazeShift as prepareShift } from "./prepareHumanGazeShift";

/** Bind the entry measurements for the recruited gaze turn. */
export function prepareMeasureHumanGaze(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanLook.IMeasure,
    "target" | "recruit" | "cue"
  >,
): (
  t: number,
  posture?: IAutoMovieMotionHumanPosture,
) => IAutoMovieResult<IAutoMovieMotionHumanLook.IMeasured, IAutoMovieMotionError, null> {
  const cued: boolean = props.cue !== undefined;
  const read: IGaze = gaze(context, props.recruit ?? "auto", cued);
  const shift: ReturnType<typeof prepareShift> = prepareShift(
    context,
    props,
    read,
  );
  return (
    t: number,
    posture?: IAutoMovieMotionHumanPosture,
  ): IAutoMovieResult<IAutoMovieMotionHumanLook.IMeasured, IAutoMovieMotionError, null> => {
    const result: ReturnType<typeof shift> = shift(t, posture);
    if (!result.success) return result;
    const measured: IAutoMovieMotionHumanLook.IMeasured = result.value.measured;
    if (!cued) return { ...result, value: measured };
    // A cued head and trunk start after the eyes, as `at` starts them.
    const value: IAutoMovieMotionHumanLook.IMeasured = {
      ...measured,
      head: measured.head > 0 ? measured.head + read.lag : 0,
      trunk: measured.trunk > 0 ? measured.trunk + read.lag : 0,
    };
    return { ...result, value };
  };
}
