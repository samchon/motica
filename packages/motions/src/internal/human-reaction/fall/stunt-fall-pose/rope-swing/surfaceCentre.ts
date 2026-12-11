import { readHumanValidation } from "../../../../human-refusal-diagnostics/readHumanValidation";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
} from "../../../../../authoring/AutoMovieMotionHumanFrame";
import { refusal as ropeLineRefusal } from "../../../../rope/rope-line/refusal";

/**
 * The world centre of a fixed prop's surface affordance.
 */
export function surfaceCentre(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  id: string,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const placed: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> = readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(subject));
  if (!placed.success) return placed;
  const reader: IAutoMovieMotionHumanPropReader = placed.value;
  const surface: IAutoMovieAffordance | undefined =
    reader.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean => item.id === id,
    );
  if (surface === undefined || reader.prop.motion !== undefined)
    return ropeLineRefusal(
      "surface",
      id,
      `${subject} has no fixed surface ${id}`,
      context.offset,
    );
  const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: {
      type: "offset",
      of: { type: "root", entity: subject },
      transform: {
        position: surface.frame.translation,
        rotation: surface.frame.rotation,
      },
    },
  })(0);
  return frame.success ? { ...frame, value: frame.value.position } : frame;
}
