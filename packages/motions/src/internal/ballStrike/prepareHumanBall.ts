import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IPreparedBall } from "./human-ball/IPreparedBall";
import type { IPlaced } from "./human-ball/IPlaced";
import { preparePlaced } from "./human-ball/preparePlaced";

/** Admit ball geometry once and locate each frame read on the film clock. */
export function prepareHumanBall(
  context: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset" | "handover">,
  reader: IAutoMovieMotionHumanPropReader,
  axis: string,
  filmTime: number = context.offset,
): IAutoMovieResult<IPreparedBall, IAutoMovieMotionError, null> {
  const shape: ReturnType<typeof preparePlaced> = preparePlaced(reader.prop, axis, filmTime);
  if (!shape.success) return shape;
  const placed: IPlaced = shape.value;
  return { ...shape, value: {
    geometry: placed,
    read(time: number): ReturnType<IPreparedBall["read"]> {
      const frame: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
        readHumanValidation(context, (): IAutoMovieRigidTransform => reader.frame(time), time - context.offset);
      return frame.success
        ? { ...frame, value: { ...placed.read(frame.value), position: frame.value.position } }
        : frame;
    },
  } };
}
