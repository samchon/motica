import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareReferenceFrameAt } from "./prepareReferenceFrameAt";

/** Check a prepared frame's up axis against the film's angular tolerance. */
export function prepareHumanReferenceLevel(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanFrame.ILevelProps, "target">,
): (t: number) => IAutoMovieResult<boolean, IAutoMovieMotionError, null> {
  const frame: ReturnType<typeof prepareReferenceFrameAt> = prepareReferenceFrameAt(
    context,
    {
      target: props.target,
    },
  );
  const least: number = Math.cos(
    (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180,
  );
  return (t: number): IAutoMovieResult<boolean, IAutoMovieMotionError, null> => {
    const read: ReturnType<typeof frame> = frame(t);
    if (!read.success) return read;
    return { ...read, value: AutoMovieEngineQuaternion.rotateVector(read.value.rotation, {
      x: 0,
      y: 1,
      z: 0,
    }).y >= least };
  };
}
